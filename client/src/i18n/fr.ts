// Le catalogue français.
//
// Typé comme `Catalog`, donc le compilateur signale toute clé manquante ou en excès.
// La version anglaise de en.ts est le schéma; ici il n'y a que la langue.
//
// Français naturel, adapté à l'interface d'un jeu de stratégie. Les nombres se formatent
// avec "fr", qui sépare les milliers avec un espace insécable (1 000); voir BCP47 en locale.ts.
//
// Comme en en.ts: pas de React et pas de window. client/server.ts charge ce fichier en Node pour
// composer les notifications push.
import { MAX_LEVEL } from "../constants.js";
import type { Fmt } from "./format.js";
import type { Catalog } from "./types.js";

export const fr: Catalog = {
  // ── Noms ────────────────────────────────────────────────────────────────────────
  "noun.planet": (f: Fmt, n: number) => f.plural(n, "planète", "planètes"),
  "noun.sun": (f: Fmt, n: number) => f.plural(n, "soleil", "soleils"),
  "noun.blackhole": (f: Fmt, n: number) => f.plural(n, "trou noir", "trous noirs"),
  "noun.base": (f: Fmt, n: number) => f.plural(n, "base", "bases"),
  "noun.comet": (f: Fmt, n: number) => f.plural(n, "météorite", "météorites"),
  "noun.probe": (f: Fmt, n: number) => f.plural(n, "sonde", "sondes"),
  "noun.superProbe": (f: Fmt, n: number) => f.plural(n, "super-sonde", "super-sondes"),
  "noun.megaprobe": (f: Fmt, n: number) => f.plural(n, "mégasonde", "mégasondes"),
  "noun.credit": (f: Fmt, n: number) => f.plural(n, "crédit", "crédits"),
  "noun.member": (f: Fmt, n: number) => f.plural(n, "membre", "membres"),

  // ── Étiquettes du bord des boutons ─────────────────────────────────────────────
  // Neuf caractères maximum et un seul mot: l'étiquette longe le bord inférieur
  // d'un bouton rond et n'est ni enroulée ni tronquée. i18n.test.ts le vérifie dans
  // toutes les langues.
  "rim.help": "Aide",
  "rim.focus": "Focus",
  "rim.ranks": "Ranking",
  "rim.clan": "Clan",
  "rim.tech": "Tech",
  "rim.command": "Commande",
  "rim.skins": "Skins",
  "rim.logs": "Logs",
  "rim.chat": "Chat",
  "rim.account": "Compte",

  // ── Infobulle de ces mêmes boutons ─────────────────────────────────────────────
  "topbar.help": "Comment jouer",
  "topbar.focus": "Focus",
  "topbar.ranks": "Classement",
  "topbar.clan": "Clan",
  "topbar.tech": "Améliorations technologiques",
  "topbar.command": "Centre de commandement",
  "topbar.skins": "Personnaliser",
  "topbar.logs": "Logs",
  "topbar.chat": "Chat",
  "topbar.account": "Compte",

  // ── Titres des panneaux ────────────────────────────────────────────────────────
  "panel.logs": "Logs",
  "panel.chat": "Chat",
  "logs.empty": "Aucun événement pour l'instant",
  "logs.push": "Notifications push",
  "logs.subscriptions": "Abonnements",
  "logs.group.planets": "Planètes",
  "logs.group.suns": "Soleils",
  "logs.group.blackHoles": "Trous noirs",
  "logs.group.clan": "Clan",
  "logs.group.other": "Autres",

  // ── Panneau de focus ───────────────────────────────────────────────────────────
  "panel.focus": "Focus",
  "focus.quickFocus": "Focus rapide",
  "focus.section.bodies": "Mes corps",
  "focus.section.movements": "Déplacements",
  "focus.bodies.empty": "Aucun corps pour l'instant",
  "focus.movements.empty": "Rien en route pour l'instant",
  "focus.col.eta": "Arrivée",
  "focus.movement.attack": "Attaques",
  "focus.movement.move": "Déplacement",
  "focus.movement.support": "Soutien",
  "focus.movement.incomingSupport": "Soutien entrant",
  "focus.movement.incomingAttack": "Attaques entrantes",
  "focus.tab.comet": "Météorites",

  // ── Centre de commandement ─────────────────────────────────────────────────────
  "cc.subject.planet": "Planètes",
  "cc.subject.sun": "Soleils",
  "cc.subject.blackhole": "Trous noirs",
  "cc.subject.base": "Bases",

  "cc.filter.probes_gt.planet": "sondes >",
  "cc.filter.probes_gt.sun": "super-sondes >",
  "cc.filter.probes_gt.blackhole": "mégasondes >",
  "cc.filter.probes_gt.base": "super-sondes >",
  "cc.filter.probes_gt.operand0": "plus de",
  "cc.filter.probes_lt.planet": "sondes <",
  "cc.filter.probes_lt.sun": "super-sondes <",
  "cc.filter.probes_lt.blackhole": "mégasondes <",
  "cc.filter.probes_lt.base": "super-sondes <",
  "cc.filter.probes_lt.operand0": "moins de",
  "cc.filter.in_galaxy": "dans la galaxie",
  "cc.filter.in_galaxy.operand0": "galaxie",
  "cc.filter.within_radius": "à distance d'un point",
  "cc.filter.within_radius.operand0": "centre x",
  "cc.filter.within_radius.operand1": "centre y",
  "cc.filter.within_radius.operand2": "distance",
  "cc.filter.within_radius.unit2": "unités de grille",
  "cc.filter.level_gt": "niveau >",
  "cc.filter.level_gt.operand0": "au-dessus de",
  "cc.filter.level_lt": "niveau <",
  "cc.filter.level_lt.operand0": "au-dessous de",
  "cc.filter.level_eq": "niveau =",
  "cc.filter.level_eq.operand0": "exactement",
  "cc.filter.max_level": (_f: Fmt) => `au niveau max (${MAX_LEVEL})`,
  "cc.filter.not_max_level": "sous le niveau max",
  "cc.filter.can_upgrade": "peut se payer une amélioration",
  "cc.filter.has_upgrade_auto": "a l'auto-amélioration",
  "cc.filter.no_upgrade_auto": "n'a pas d'auto-amélioration",
  "cc.filter.has_attack_auto.planet": "a l'automatisation de sondes",
  "cc.filter.has_attack_auto.sun": "a l'automatisation de super-sondes",
  "cc.filter.no_attack_auto.planet": "n'a pas d'automatisation de sondes",
  "cc.filter.no_attack_auto.sun": "n'a pas d'automatisation de super-sondes",
  "cc.filter.auto_targets_same_tier.planet": "l'automatisation vise une planète",
  "cc.filter.auto_targets_same_tier.sun": "l'automatisation vise un soleil",
  "cc.filter.auto_targets_upper_tier.planet": "l'automatisation vise un soleil",
  "cc.filter.auto_targets_upper_tier.sun": "l'automatisation vise le trou noir",
  "cc.filter.auto_threshold_gt": "seuil d'automatisation >",
  "cc.filter.auto_threshold_gt.operand0": "au-dessus de",
  "cc.filter.auto_threshold_lt": "seuil d'automatisation <",
  "cc.filter.auto_threshold_lt.operand0": "au-dessous de",
  "cc.filter.no_automation": "inactif (sans automatisation)",
  "cc.filter.near_friendly_sun": "dans le rayon d'un soleil ou d'une base alliée",
  "cc.filter.not_near_friendly_sun": "hors du rayon d'un soleil ou d'une base alliée",
  "cc.filter.under_attack": "sous attaque",
  "cc.filter.planets_in_radius_gt": "vos planètes dans le rayon >",
  "cc.filter.planets_in_radius_gt.operand0": "plus de",
  "cc.filter.owner_mine": "les vôtres",
  "cc.filter.owner_neutral": "sans propriétaire",
  "cc.filter.owner_hostile": "aux mains d'un autre",
  "cc.filter.collapse_ready": "prêt à s'effondrer",
  "cc.filter.sun_control_gte": "votre contrôle de soleils ≥",
  "cc.filter.sun_control_gte.operand0": "au moins",
  "cc.filter.sun_control_gte.unit0": "%",

  "cc.action.set_upgrade_auto": "Activer l'auto-amélioration",
  "cc.action.clear_upgrade_auto": "Désactiver l'auto-amélioration",
  "cc.action.upgrade_once": "Monter d'un niveau",
  "cc.action.upgrade_max": "Améliorer au maximum possible",
  "cc.action.upgrade_base_once": "Monter d'un niveau",
  "cc.action.upgrade_base_max": "Améliorer au maximum possible",
  "cc.action.clear_attack_auto": "Retirer l'automatisation de sondes",
  "cc.action.relay_nearest_sun": "Automatiser vers le soleil allié le plus proche",
  "cc.action.relay_nearest_sun.operand": "seuil",
  "cc.action.relay_picked_target": "Automatiser vers la cible choisie",
  "cc.action.relay_picked_target.operand": "seuil",
  "cc.action.send_nearest_sun": "Envoyer des sondes au soleil allié le plus proche",
  "cc.action.send_nearest_sun.operand": "pourcentage",
  "cc.action.send_nearest_sun.unit": "%",
  "cc.action.send_picked_target": "Envoyer des sondes vers la cible choisie",
  "cc.action.send_picked_target.operand": "pourcentage",
  "cc.action.send_picked_target.unit": "%",
  "cc.action.send_nearest_neutral_planet": "Envoyer des sondes à la planète sans propriétaire la plus proche",
  "cc.action.send_nearest_neutral_planet.operand": "pourcentage",
  "cc.action.send_nearest_neutral_planet.unit": "%",
  "cc.action.send_nearest_neutral_sun": "Envoyer des sondes au soleil sans propriétaire le plus proche",
  "cc.action.send_nearest_neutral_sun.operand": "pourcentage",
  "cc.action.send_nearest_neutral_sun.unit": "%",
  "cc.action.send_nearest_player_planet": "Envoyer des sondes à la planète du joueur choisi la plus proche",
  "cc.action.send_nearest_player_planet.operand": "pourcentage",
  "cc.action.send_nearest_player_planet.unit": "%",
  "cc.action.relay_black_hole": "Automatiser vers le trou noir de la galaxie",
  "cc.action.relay_black_hole.operand": "seuil",
  "cc.action.relay_picked_sun": "Automatiser vers le soleil choisi",
  "cc.action.relay_picked_sun.operand": "seuil",
  "cc.action.clear_relay": "Retirer l'automatisation de super-sondes",
  "cc.action.send_black_hole": "Envoyer des super-sondes au trou noir de la galaxie",
  "cc.action.send_black_hole.operand": "pourcentage",
  "cc.action.send_black_hole.unit": "%",
  "cc.action.send_picked_sun": "Envoyer des super-sondes vers le soleil choisi",
  "cc.action.send_picked_sun.operand": "pourcentage",
  "cc.action.send_picked_sun.unit": "%",
  "cc.action.send_nearest_neutral_sun_from_sun": "Envoyer des super-sondes au soleil sans propriétaire le plus proche",
  "cc.action.send_nearest_neutral_sun_from_sun.operand": "pourcentage",
  "cc.action.send_nearest_neutral_sun_from_sun.unit": "%",
  "cc.action.select_on_map": "Sélectionner sur la carte",
  "cc.targetPlayer.label": "joueur cible",
  "cc.targetPlayer.placeholder": "choisir un joueur",

  "cc.error.tooManyFilters": (f: Fmt, max: string) => `Maximum ${f.n(+max)} filtres.`,
  "cc.error.unknownFilter": "Filtre inconnu.",
  "cc.error.filterWrongSubject": "Un filtre ne s'applique pas à cette sélection.",
  "cc.error.filterMissingValue": "Un filtre est dépourvu de valeur.",
  "cc.error.filterNeedsNumber": (_f: Fmt, label: string) => `${label} a besoin d'un nombre.`,
  "cc.error.operandRange": (f: Fmt, label: string, min: string, max: string) =>
    `${label} doit être entre ${f.n(+min)} et ${f.n(+max)}.`,
  "cc.error.duplicateFilter": "Ce filtre est déjà dans la liste.",
  "cc.error.contradictoryFilters": "Ces deux filtres se contredisent.",
  "cc.error.requiresFilter": (_f: Fmt, label: string) => `Ajoutez d'abord "${label}".`,
  "cc.error.emptyRange": "Aucun corps ne peut correspondre à cette plage.",
  "cc.error.unknownAction": "Action inconnue.",
  "cc.error.actionWrongSubject": "Cette action ne s'applique pas à cette sélection.",
  "cc.error.pickSun": "Choisissez un soleil sur la carte.",
  "cc.error.pickPlayer": "Choisissez un joueur.",
  "cc.error.pickTarget": "Choisissez une cible sur la carte.",

  "cc.section.filter": "Filtre",
  "cc.section.action": "Action",
  "cc.selectOnMap": "Corps",
  "cc.viewCentre": "Centre de la vue",
  "cc.readout.point": (f: Fmt, x: string, y: string) => `centré sur ${f.n(+x)}, ${f.n(+y)}`,
  "cc.readout.galaxy": (f: Fmt, id: string) => `galaxie n° ${f.n(+id)}`,
  "cc.galaxyInView": "Galaxie en vue",
  "cc.checkingWithServer": "Consultation du serveur…",
  "cc.pickOneBody": "Choisissez d'abord exactement une planète ou un soleil sur la carte.",
  "cc.verifyToRent": "Vérifiez votre adresse pour louer le Centre de commandement.",
  "cc.chooseFilter": "Choisir un filtre",
  "cc.removeFilter": (_f: Fmt, label: string) => `Retirer ${label}`,
  "cc.noFilters": (_f: Fmt, subject: string) => `Aucun filtre : tous vos ${subject}.`,
  "cc.selectedOnMap": (f: Fmt, n: string, subject: string) =>
    `${f.n(+n)} ${subject} sélectionnés sur la carte.`,
  "cc.running": (f: Fmt, action: string, n: string, subject: string) =>
    `Exécution de "${action}" sur ${f.n(+n)} ${subject}.`,
  "cc.confirmDetail": (f: Fmt, action: string, changed: string, matched: string, subject: string) =>
    `${action} — ${f.n(+changed)} de vos ${f.n(+matched)} ${subject} correspondants changeront.`,

  // CPU : la réserve qu'une commande dépense, et pourquoi Appliquer est désactivé.
  "cc.cpu.label": "CPU",
  "cc.cpu.pool": (f: Fmt, cpu: number, max: number) => `${f.n(cpu)} / ${f.n(max)}`,
  "cc.cpu.rate": (f: Fmt, perMin: number) => `+${f.n(perMin)}/min`,
  "cc.cpu.cost": (f: Fmt, each: number, n: number, noun: string, total: number) =>
    `${f.n(each)} CPU chacun · ${f.n(n)} ${noun} · ${f.n(total)} CPU`,
  "cc.cpu.short": (f: Fmt, needed: number, have: number) =>
    `CPU insuffisant : ${f.n(needed)} requis, ${f.n(have)} disponible.`,
  "cc.cpu.ready": (f: Fmt, minutes: number) =>
    `Prêt dans ${f.n(minutes)} ${f.plural(minutes, "minute", "minutes")}.`,
  "cc.cpu.narrow": "Une réserve complète ne suffit pas; affinez le filtre ou autorisez l'exécution partielle.",
  "cc.cpu.partial": (f: Fmt, fit: number, total: number, noun: string, needed: number, have: number) =>
    `S'applique à ${f.n(fit)} sur ${f.n(total)} ${noun} : ${f.n(needed)} CPU requis, ${f.n(have)} disponible.`,
  "cc.allowPartial": "Autoriser l'exécution partielle",
  "cc.rentToApply": "Louez le Centre de commandement pour appliquer une commande.",
  "cc.boost.active": (f: Fmt, mult: number, ms: number) => `Régénération x${f.n(mult)}, encore ${f.duration(ms)}`,
  "cc.boost.buy": (f: Fmt, mult: number, hours: number, credits: number) =>
    `Régénération x${f.n(mult)} pendant ${f.n(hours)} h · ${f.n(credits)} crédits`,
  "cc.boost.extend": (f: Fmt, hours: number, credits: number) => `Prolonger de ${f.n(hours)} h · ${f.n(credits)} crédits`,
  "cc.boost.buyDetail": (f: Fmt, mult: number, hours: number, credits: number) =>
    `${f.n(credits)} crédits pour ${f.n(hours)} heures de régénération du CPU à x${f.n(mult)}. La taille de la réserve ne change pas.`,
  "cc.boost.extendDetail": (f: Fmt, hours: number, credits: number) =>
    `${f.n(credits)} crédits ajoutent ${f.n(hours)} heures au boost en cours.`,

  // Requêtes sauvegardées.
  "cc.preset.section": "Préréglages",
  "cc.preset.name": "Nom du préréglage",
  "cc.preset.save": "Enregistrer",
  "cc.preset.saved": (_f: Fmt, name: string) => `Enregistré sous « ${name} ».`,
  "cc.preset.saveFailed": (_f: Fmt, name: string) => `Impossible d'enregistrer « ${name} ».`,
  "cc.preset.delete": (_f: Fmt, name: string) => `Supprimer ${name}`,
  "cc.preset.full": (f: Fmt, max: number) =>
    `${f.n(max)} préréglages enregistrés. Supprimez-en un ou enregistrez sur un nom existant.`,
  "cc.preset.every": (f: Fmt, minutes: number) => `Toutes les ${f.n(minutes)} min`,
  "cc.preset.nextRun": (f: Fmt, ms: number) => `prochaine dans ${f.duration(ms)}`,
  "cc.preset.minutesUnit": "min",
  "cc.preset.schedule": "Planifier",
  "cc.preset.scheduleFor": (_f: Fmt, name: string) => `Planifier ${name}`,
  "cc.preset.scheduleMinutes": (_f: Fmt, name: string) => `Minutes entre les exécutions de ${name}`,
  "cc.preset.stop": "Arrêter",
  "cc.preset.stopFor": (_f: Fmt, name: string) => `Arrêter la planification de ${name}`,
  "cc.preset.scheduleFailed": (_f: Fmt, name: string) => `Impossible de planifier « ${name} ».`,
  "cc.preset.status.ran": (f: Fmt, changed: number, at: number) =>
    `Dernière exécution ${f.ago(at)} : ${f.n(changed)} modifiés.`,
  "cc.preset.status.partial": (f: Fmt, changed: number, at: number) =>
    `Dernière exécution ${f.ago(at)} : ${f.n(changed)} modifiés, arrêtée faute de CPU. La prochaine reprend à cet endroit.`,
  "cc.preset.partialMarker": "partiel",
  "cc.preset.status.noCpu": (f: Fmt, at: number) => `Dernière exécution ${f.ago(at)} : ignorée, pas assez de CPU.`,
  "cc.preset.status.rentLapsed": (f: Fmt, at: number) =>
    `Dernière exécution ${f.ago(at)} : ignorée, l'abonnement a expiré. Elle reprend après renouvellement.`,
  "cc.preset.status.busy": (f: Fmt, at: number) =>
    `Dernière exécution ${f.ago(at)} : ignorée, la précédente était encore en cours.`,
  "cc.preset.status.invalid": (f: Fmt, at: number) =>
    `Planification arrêtée ${f.ago(at)} : cette requête ne peut plus être exécutée.`,

  // La liste de correspondances et ce qui s'affiche à côté de la cible choisie sur la carte.
  "cc.matchesCount": (f: Fmt, total: number) => `Correspondances (${f.n(total)})`,
  "cc.col.id": "ID",
  "cc.col.level": "Niveau",
  "cc.col.probes": "Garnison",
  "cc.sortBy": (_f: Fmt, column: string) => `Trier par ${column}`,
  "cc.noTarget": "pas de cible",
  "cc.targetPlanet": (f: Fmt, id: number) => `planète n° ${f.n(id)}`,
  "cc.targetSun": (f: Fmt, id: number) => `soleil n° ${f.n(id)}`,

  // ── Panneaux ───────────────────────────────────────────────────────────────────
  "panel.leaderboard": "Classement",
  "panel.player": "Joueur",
  "panel.tech": "Améliorations technologiques",
  "ranks.tabPlayers": "Joueurs",
  "ranks.tabClans": "Clans",
  "ranks.player": "Joueur",
  "ranks.clan": "Clan",
  "ranks.energy": "Énergie",
  "ranks.members": "Membres",
  "ranks.noPlayers": "Aucun joueur pour l'instant",
  "ranks.noClans": "Aucun clan pour l'instant",
  "player.guest": "Invité",

  "chat.joinClanToUse": "Rejoignez un clan pour utiliser le chat du clan",
  "chat.empty": "Aucun message pour l'instant",
  "chat.placeholderClan": "Message pour votre clan…",
  "chat.placeholderGlobal": "Tapez un message…",
  "chat.tabGlobal": "Global",
  "chat.tabClan": "Clan",
  "chat.send": "Envoyer",
  "chat.translateToggle": "Traduire les messages",
  "chat.translatedFrom": (_f: Fmt, language: string) => `Langue d’origine : ${language}`,
  "chat.showOriginal": "Voir l’original",
  "chat.showTranslation": "Voir la traduction",
  "chat.translateNeedsDownload": (_f: Fmt, languages: string) => `Traduire depuis : ${languages} demande un téléchargement unique dans votre navigateur.`,
  "chat.translateNeedsDetector": "La traduction demande un téléchargement unique dans votre navigateur.",
  "chat.translateDownload": "Télécharger",
  "chat.translateDownloading": (_f: Fmt, percent: number) => `Téléchargement du modèle de traduction : ${percent} %`,
  // ── Patch notes ─────────────────────────────────────────────────────────────
  "patchNotes.heading": "Notes de mise à jour",
  "patchNotes.readAll": "Voir toutes les notes de mise à jour",

  "tips.heading": "Conseil",
  "tips.next": "Conseil suivant",
  "tips.dontShow": "Ne plus afficher",
  "tips.sendModifiers.title": "Envoyer sans la bague",
  "tips.sendModifiers.body":
    "Maintenez un chiffre pendant que vous traînez pour ignorer la bague : 1 à 9 envoient de 10% à 90% de la garnison, 0 envoie tout. Maintenez C pour envoyer juste ce qu'il faut pour prendre la cible.",
  "tips.automation.title": "Ordres permanents",
  "tips.automation.body":
    "Maintenez ESPACE pendant que vous traînez pour définir une automatisation au lieu de lancer une fois. La source attaquera alors cette cible d'elle-même chaque fois qu'elle dépasse le seuil.",
  "tips.boxSelect.title": "Sélectionner plusieurs planètes",
  "tips.boxSelect.body":
    "B bascule la sélection par cadre, et un cadre tracé en ce mode remplace votre sélection sauf si vous maintenez Maj. Ctrl ou Cmd et traîner trace un cadre sans activer le mode, et ajoute toujours.",
  "tips.pan.title": "Déplacer la caméra",
  "tips.pan.body":
    "WASD ou les flèches déplacent la vue. La molette zoome, comme + et -. Pendant un traînage de lancement, maintenir le curseur au bord de l'écran déplace aussi la vue.",
  "tips.touch.title": "Contrôles tactiles",
  "tips.touch.body": "Touchez un corps pour son menu, et gardez le doigt dessus pour son menu ou la fiche de son propriétaire même avec une sélection. Faites glisser depuis votre planète ou votre soleil vers une cible, puis appuyez sur Envoyer sur le cadran ; glisser hors de l'anneau annule le réglage. Avec une sélection, toucher vos corps les ajoute ou les retire. Cadre et Cadre+ tracent une sélection ; deux doigts pincent pour zoomer.",
  "tips.install.title": "Installer comme une application",
  "tips.install.body":
    "Ajoutez SWARM à votre écran d'accueil. Il s'ouvre en plein écran, sans l'interface du navigateur.",
  "tips.invite.title": "Inviter des amis pour des crédits",
  "tips.invite.body": (f: Fmt, reward: number, energy: number) =>
    `Le panneau Personnaliser contient votre lien d'invitation. Vous gagnez ${f.n(reward)} crédits quand quelqu'un qui le suit atteint ${f.n(energy)} d'énergie totale, et il n'y a pas de limite aux invitations payées.`,
  "tips.borderToll.title": "Choisissez vos passages de frontière",
  "tips.borderToll.body": (f: Fmt, graceDays: number, decayPerDay: number, openDays: number) =>
    `Une galaxie qui protège de nouveaux joueurs est inaccessible pendant ses ${f.n(graceDays)} premiers jours. Ensuite le péage baisse de ${f.n(decayPerDay)}% par jour, jusqu'à atteindre 0 au jour ${f.n(openDays)}. Une galaxie n'a toujours aucune frontière.`,
  "tips.instability.title": "Les galaxies ne durent pas éternellement",
  "tips.instability.body": (f: Fmt, instabilityDays: number, startRate: number) =>
    `Le trou noir d'une galaxie devient instable à ${f.n(instabilityDays)} jours et commence à consommer sa propre garnison, ${f.n(startRate)} mégasonde le premier jour puis deux fois plus chaque jour suivant. S'il atteint 0, la galaxie s'effondre et ne paie personne.`,
  "tips.collapse.title": "Effondrer une galaxie",
  "tips.collapse.body": (f: Fmt, megaprobes: number) =>
    `Effondrer un trou noir exige ${f.n(megaprobes)} mégasondes en garnison et que vous ou un allié de clan possédiez tous les soleils de la galaxie. Il ajoute en permanence 1 énergie par minute à chaque soleil que vous possédez, partout, et chaque membre de clan possédant un soleil dans la galaxie le reçoit aussi.`,

  "quest.heading": "Quêtes",
  "quest.show": "Afficher les quêtes",
  "quest.hide": "Masquer les quêtes",
  "quest.conquerPlanet.title": "Conquérir une planète",
  "quest.conquerPlanet.body":
    "Traînez depuis votre planète vers une planète cible et relâchez. Une bague apparaît : traînez-la pour choisir le nombre de sondes à envoyer, puis relâchez pour lancer. (Raccourci : maintenez 0 pendant que vous traînez pour envoyer tout.)",
  "quest.conquerPlanet.bodyTouch":
    "Faites glisser votre planète vers une planète cible et levez le doigt. Une bague apparaît : tournez-la pour choisir le nombre de sondes, puis appuyez sur Envoyer. Ou touchez votre planète, choisissez Envoyer, puis touchez la cible.",
  "quest.expand.title": "S'étendre",
  "quest.expand.body": (f: Fmt, count: number) =>
    `Prenez d'autres planètes neutres jusqu'à en posséder ${f.n(count)}. Le nombre sur une planète est sa garnison, et tout essaim plus grand la prend.`,
  "quest.gather.title": "Rassembler des sondes",
  "quest.gather.body":
    "Traînez depuis l'une de vos planètes vers une autre des vôtres : les sondes rejoignent sa garnison. Chacune de vos planètes produit des sondes, donc les rassembler sur une seule est le moyen rapide de payer une amélioration.",
  "quest.gather.bodyTouch":
    "Faites glisser l'une de vos planètes vers une autre des vôtres et appuyez sur Envoyer, ou touchez une planète, choisissez Envoyer et touchez l'autre. Les sondes rejoignent sa garnison, le moyen rapide de payer une amélioration.",
  "quest.upgradePlanet.title": "Améliorer une planète",
  "quest.upgradePlanet.body": (f: Fmt, cost: number) =>
    `Rassemblez ${f.n(cost)} sondes sur une planète, cliquez ou touchez-la et choisissez Améliorer dans son menu. Une planète qui peut payer une amélioration clignote. Les niveaux supérieurs produisent plus vite.`,
  "quest.conquerSun.title": "Conquérir un soleil",
  "quest.conquerSun.body": (f: Fmt, cost: number) =>
    `Traînez depuis l'une de vos planètes vers un soleil. À l'arrivée, chaque lot de ${f.n(cost)} sondes devient 1 super-sonde et le reste est perdu. Le nombre sur un soleil est le nombre de super-sondes qui le défendent, et il vous en faut davantage.`,
  "quest.skip": "Passer le tutoriel",
  "quest.skipTitle": "Passer le tutoriel ?",
  "quest.skipDetail": (_f: Fmt, amount: string) =>
    `Toutes les quêtes sont marquées comme terminées et leurs récompenses restantes, ${amount}, ne sont pas versées. Clan, Tech, Commande et Skins apparaissent tout de suite.`,
  "quest.skipConfirm": "Passer le tutoriel",
  "quest.toast.complete": (_f: Fmt, title: string, reward: string) =>
    `Quête terminée : ${title}. +${reward}`,
  "quest.toast.unlocked": (_f: Fmt, names: string) =>
    `Nouveau dans la barre du haut : ${names}.`,

  "tech.velocity": "Vélocité",
  "tech.construction": "Construction",
  "tech.defense": "Défense",
  "tech.toughness": "Robustesse",
  "tech.conversion": "Conversion",
  "tech.assault": "Assaut",
  "tech.salvage": "Récupération",
  "tech.navigation": "Navigation",
  "tech.terraforming": "Terraformation",
  "tech.velocity.desc": (_f: Fmt, x: string) => `Vitesse de l'essaim ×${x}`,
  "tech.construction.desc": (_f: Fmt, x: string) => `Production ×${x}`,
  "tech.defense.desc": (_f: Fmt, x: string) => `Défense près des soleils ou bases ×${x}`,
  "tech.toughness.desc": (_f: Fmt, pct: string) => `récupérez ${pct}% des pertes`,
  "tech.conversion.desc": (_f: Fmt, pct: string) => `super-sondes ${pct}% moins cher`,
  "tech.assault.desc": (_f: Fmt, x: string) => `Attaque près des soleils ou bases ×${x}`,
  "tech.salvage.desc": (_f: Fmt, pct: string) => `récupère ${pct}% des pertes à l\u2019attaque`,
  "tech.navigation.desc": (_f: Fmt, pct: string) => `${pct}% de pertes en moins entre galaxies`,
  "tech.terraforming.desc": (_f: Fmt, pct: string) => `niveaux de planète ${pct}% moins cher`,
  "tech.branch.economy": "Économie",
  "tech.branch.offense": "Attaque",
  "tech.branch.defense": "Défense",
  "tech.branch.logistics": "Logistique",
  "tech.requires": (_f: Fmt, name: string, level: number) => `Nécessite ${name} niv ${level}`,
  "tech.resetAll": "Réinitialiser toutes les améliorations",
  "tech.max": "MAX",
  "tech.energyBlurb":
    "Gagnez l'énergie des soleils. Les améliorations s'appliquent uniquement dans le rayon d'un soleil ou d'une base que vous possédez ou qu'un allié du clan possède.",
  "tech.energyLine": (f: Fmt, energy: number) => `Énergie : ${f.n(energy)}`,
  "tech.collapseBonus": (f: Fmt, count: number, rate: number) =>
    `${f.n(count)} ${f.plural(count, "effondrement", "effondrements")}, chaque soleil rapporte désormais ${f.n(rate)} au lieu de 1`,
  "tech.level": (f: Fmt, level: number) => `Niv ${f.n(level)}`,
  "tech.energyProgress": (f: Fmt, have: number, cost: number) => `${f.n(have)} / ${f.n(cost)} énergie`,
  "tech.costEnergy": (f: Fmt, cost: number) => `${f.n(cost)} énergie`,
  "tech.refundsEnergy": (f: Fmt, amount: number) => `Rembourse ${f.n(amount)} énergie`,
  "tech.resetFor": (f: Fmt, cost: number) => `Réinitialiser toutes les améliorations · ${f.n(cost)} crédits`,
  "tech.resetConfirmDetail": (f: Fmt, cost: number, refund: number) =>
    `Dépenser ${f.n(cost)} crédits pour réinitialiser chaque amélioration au niveau 0 et rembourser ${f.n(refund)} énergie.`,

  "common.confirm": "Confirmer",
  "common.ok": "OK",
  "common.saving": "Enregistrement…",
  "common.cancel": "Annuler",
  "common.close": "Fermer",
  "install.label": "Installer",
  "install.title": "Installer l'application",
  "install.cta": "Installer SWARM",

  // ── Invite d'installation (mobile, fenêtre contextuelle au chargement) ──────────────
  "installPrompt.title": "Installer SWARM",
  "installPrompt.body":
    "Ajoutez SWARM à votre écran d'accueil. Il s'ouvre en plein écran, sans barre d'adresse du navigateur.",
  "installPrompt.install": "Installer",

  "install.iosHelp":
    "Appuyez sur le bouton Partager de la barre du navigateur, puis sur Ajouter à l'écran d'accueil.",

  // État de la connexion, affiché en jeu tant que le socket est coupé. Pas sur l'écran
  // d'accueil, qui a sa propre ligne de statut directement à partir de ConnectPhase.
  "conn.reconnecting":
    "Reconnexion en cours. Ce que vous voyez date d'avant la coupure, et rien de ce que vous faites n'est envoyé.",
  "conn.offline":
    "Aucune connexion. Ce que vous voyez date d'avant la coupure, et rien de ce que vous faites n'est envoyé.",
  // ── Clan ────────────────────────────────────────────────────────────────────────
  "panel.clan": "Clan",
  "clan.notInAClan": "Vous n'êtes dans aucun clan.",
  "clan.energyNote":
    "L'énergie, la technologie et le prestige ne sont jamais partagés et restent sur votre propre compte. Dès que vous rejoignez un clan, vos améliorations s'appliquent aussi dans le rayon du soleil ou de la base d'un allié du clan.",
  "clan.verifyToJoin": "Vérifiez votre e-mail pour fonder ou rejoindre un clan.",
  "clan.namePlaceholder": "Nom du clan",
  "clan.usernamePlaceholder": "Nom d'utilisateur",
  "clan.unknownClan": "Clan inconnu",
  "clan.unknownPlayer": "Inconnu",
  "clan.roleOwner": "Propriétaire",
  "clan.roleLeader": "Chef",
  "clan.promote": "Promouvoir",
  "clan.demote": "Rétrograder",
  "clan.promoteToLeader": "Promouvoir chef",
  "clan.demoteToMember": "Rétrograder membre",
  "clan.error.emptyName": "Le nom ne peut pas être vide",
  "clan.error.playerNotFound": "Joueur introuvable",
  "clan.error.playerNotVerified": "Ce joueur n'a pas vérifié son e-mail",
  "clan.create": "Créer un clan",
  "clan.disband": "Dissoudre le clan",
  "clan.leave": "Quitter le clan",
  "clan.kick": "Expulser",
  "clan.invite": "Inviter",
  "clan.join": "Rejoindre",
  "clan.decline": "Décliner",
  "clan.pendingInvites": "Invitations en attente",
  "clan.invitePlayer": "Inviter un joueur",
  "clan.badgeOwner": "PROPRIÉTAIRE",
  "clan.badgeLeader": "CHEF",
  "clan.members": "Membres",

  "player.focusOnMap": "Voir sur la carte",
  "player.clanMember": "Membre du clan",
  "player.kickFromClan": "Expulser du clan",
  "player.inviteToClan": "Inviter au clan",
  "player.cancelInvite": "Annuler l'invitation",
  "player.planetsCount": (f: Fmt, n: number) => `Planètes : ${f.n(n)}`,
  "player.galaxiesCollapsed": (f: Fmt, n: number) => `Galaxies effondrées : ${f.n(n)}`,
  "player.energyPerSunPerMin": (f: Fmt, rate: number) => `${f.n(rate)} énergie/soleil/min`,
  "player.invitedYouToJoin": (_f: Fmt, clanName: string | null) =>
    `Invité à rejoindre ${clanName ?? "son clan"}`,

  // ── Compte ──────────────────────────────────────────────────────────────────────
  "panel.account": "Compte",
  "user.guest": "Invité",
  "user.usernamePlaceholder": "nom d'utilisateur",
  "user.editUsername": "Modifier le nom d'utilisateur",
  "user.verified": "Vérifiée",
  "user.linkEmail": "Lier une adresse",
  "user.changeEmail": "Changer l'adresse",
  "user.error.usernameLength": (f: Fmt, max: number) => `Le nom doit avoir entre 1 et ${f.n(max)} caractères`,
  "user.error.usernameTaken": "Ce nom est déjà pris",
  "user.error.usernameFailed": "Impossible d'enregistrer le nom. Réessayez.",
  "user.guestWarning":
    "Les comptes invités ne sont pas permanents. Vous risquez de perdre l'accès au bout d'un moment. Liez une adresse pour conserver votre compte.",
  "user.mailOnNewGalaxy": "Recevoir un email si une nouvelle galaxie apparaît",
  "user.showTips": "Afficher un conseil au démarrage du jeu",
  "user.colourVision": "Vision des couleurs",
  "user.colourVision.default": "Par défaut",
  "user.colourVision.protanDeutan": "Protanopie / Deutéranopie (rouge-vert)",
  "user.colourVision.tritan": "Tritanopie (bleu-jaune)",
  "user.colourVision.highContrast": "Contraste élevé",
  "user.logOut": "Déconnexion",
  "user.logOutGuestWarning":
    "La déconnexion abandonne ce compte invité. Il n'y a aucun moyen de revenir sans adresse, et jouer à nouveau sur cet appareil nécessite un compte.",
  "user.restart": "Recommencer",
  "user.confirmRestart": "Confirmer",
  "user.restartWarning": "Cela vous éliminera et vous fera redémarrer sur une nouvelle planète.",
  "user.restarting": "Redémarrage…",
  "user.restartFailed": "Le redémarrage a échoué. Réessayez.",
  "outOfPlanets.title": "Plus aucune planète",
  "outOfPlanets.detail":
    "Vous ne possédez plus ni planète, ni soleil, ni trou noir, ni base, ni météorite. Redémarrer vous place sur un nouveau système natal et conserve votre nom, votre couleur, vos crédits, votre technologie et votre prestige.",

  // ── Vérification par email ───────────────────────────────────────────────────────
  "verify.sending": "Envoi en cours…",
  "verify.sendCode": "Envoyer le code",
  "verify.codeSentTo": (_f: Fmt, email: string) =>
    `Code envoyé à ${email}. Entrez le code à 6 chiffres.`,
  "verify.codePlaceholder": "000000",
  "verify.verifying": "Vérification en cours…",
  "verify.verify": "Vérifier",
  "verify.error.sendFailed": "Impossible d'envoyer l'email",
  "verify.error.failed": "La vérification a échoué",
  "verify.error.badEmail": "Entrez une adresse valide",
  "verify.error.badCode": "Entrez le code à 6 chiffres",
  "verify.enterEmail": "Entrez votre adresse pour vous connecter",
  "verify.title": "Se connecter ou créer un compte",
  "verify.recoverHint": "La même adresse vous reconnecte sur n'importe quel appareil.",
  "verify.reEnterEmail": "Utiliser une autre adresse",
  "verify.emailPlaceholder": "adresse@exemple.com",
  "verify.newEmailPlaceholder": "nouvelle-adresse@exemple.com",
  "api.verify.invalidEmail": "Adresse non valide",
  "api.verify.authRequired": "Un jeton d'authentification est requis",
  "api.verify.sendFailed": "Impossible d'envoyer l'email de vérification",
  "api.verify.invalidCode": "Code non valide",
  "api.verify.noPending": "Aucune vérification en attente. Demandez un nouveau code.",
  "api.verify.expired": "Le code a expiré. Demandez un nouveau code.",
  "api.verify.tooManyAttempts": "Trop de tentatives. Demandez un nouveau code.",
  "api.verify.unavailable": "Service indisponible. Réessayez plus tard.",
  "api.verify.failed": "La vérification a échoué",
  "api.verify.emailTaken": "Cette adresse appartient déjà à un autre compte.",

  // ── Email transactionnel ────────────────────────────────────────────────────────
  "email.newGalaxy.subject": "SWARM - Une nouvelle galaxie est apparue!",
  "email.newGalaxy.lead": "Une <strong>nouvelle galaxie</strong> vient d'apparaître.",
  "email.newGalaxy.body": "Soyez parmi les premiers à réclamer un territoire avant qu'elle se remplisse.",
  "email.newGalaxy.cta": "Revenez et réclamez votre territoire!",
  "email.unsubscribe": "Se désabonner des notifications",
  "email.verify.subject": "Votre code de vérification SWARM",
  "email.verify.lead": "Saisissez ce code pour vérifier votre e-mail :",
  "email.verify.expires": (f: Fmt, minutes: number) => `Ce code expire dans ${minutes} ${f.plural(minutes, "minute", "minutes")}.`,

  // ── Cosmétiques et magasin ──────────────────────────────────────────────────────
  "panel.cosmetics": "Personnaliser",
  "skins.commandCenter": "Centre de commandement",
  "skins.rent": "Louer",
  "skins.renew": "Renouveler",
  "skins.colour": "Couleur",
  "skins.colourHue": "Teinte",
  "skins.applyColour": "Appliquer la couleur",
  "skins.skins": "Skins",
  "skins.particleEffects": "Effets de particules",
  "skins.emotes": "Émotes",
  "skins.emoteFree": "Gratuit",
  "skins.emoteOwned": "Possédé",
  "skins.emotesNote": (f: Fmt, minutes: number) => `Choisissez Émote dans le cadran d'un de vos corps. Tout le monde la voit pendant ${f.n(minutes)} minutes.`,
  "skins.equip": "Équiper",
  "skins.equipped": "Équipée",
  "skins.copy": "Copier",
  "skins.copied": "Copié",
  "skins.noInvites": "Aucune invitation pour l'instant.",
  "skins.generatingLink": "Génération de votre lien…",
  "skins.verifyToSpend":
    "Vérifiez votre adresse pour dépenser des crédits et en acheter plus. Les crédits gagnés à partir de météorites et de quêtes sont conservés.",
  "skins.inviteFriends": "Inviter des amis",
  "skins.referralLine": (f: Fmt, reward: number, energy: number) =>
    `${f.n(reward)} crédits quand quelqu'un qui suit votre lien atteint ${f.n(energy)} d'énergie totale.`,
  "skins.buyFor": (f: Fmt, price: number) => `Acheter · ${f.n(price)}`,
  "skins.buyNamed": (_f: Fmt, name: string) => `Acheter ${name}`,
  "skins.spendDetail": (f: Fmt, price: number, before: number, after: number) =>
    `Dépenser ${f.n(price)} crédits — solde ${f.n(before)} → ${f.n(after)}.`,
  "skins.creditsBalance": (f: Fmt, credits: number) => `Crédits : ${f.n(credits)}`,
  "skins.packBonus": (f: Fmt, n: number) => `+${f.n(n)} en bonus`,
  "skins.bonusEndsIn": (_f: Fmt, name: string, left: string) => `${name} se termine dans ${left}`,
  "skins.bestValue": "Meilleure offre",
  "sale.body": "Chaque pack donne des crédits en plus jusqu'à la fin du compte à rebours.",
  "sale.name.irregular": "Crédits bonus",
  "sale.name.christmas": "Bonus de Noël",
  "sale.name.black-friday-2026": "Bonus Black Friday",
  "skins.inviteStats": (f: Fmt, invited: number, rewarded: number, earned: number) =>
    `Invités : ${f.n(invited)} · Récompensés : ${f.n(rewarded)} · Gagné : ${f.n(earned)} crédits`,
  "skins.applyColourFor": (f: Fmt, price: number) => `Appliquer la couleur · ${f.n(price)} crédits`,

  // ── Menus radiaux ──────────────────────────────────────────────────────────────
  "radial.close": "Fermer",
  "radial.cancel": "Annuler",
  "radial.upgrade": "Améliorer",
  "radial.build": "Construire",
  "radial.mark": "Marquer",
  "radial.owner": "Propriétaire",
  "radial.abandon": "Abandonner",
  "radial.auto": "Auto",
  "radial.select": "Choisir",
  "radial.selected": "Choisi",
  "radial.collapse": "Effondrer",
  "radial.unstableIn": (_f: Fmt, duration: string) => `instable, ${duration} restant`,
  "radial.unstableBite": (f: Fmt, count: number, duration: string) =>
    `mange ${f.n(count)} ${f.plural(count, "mégasonde", "mégasondes")} dans ${duration}`,
  "radial.unstableHold": (f: Fmt, perDay: number) => `${f.n(perDay)} par jour pour tenir`,
  "radial.blackHole": "Trou noir",
  "radial.intergalactic": "INTERGALACTIQUE",
  "radial.someIntergalactic": "CERTAINES SOURCES INTERGALACTIQUES",
  "radial.unreachable": "INACCESSIBLE",
  "radial.lostInTransit": (f: Fmt, pct: number) => `${f.n(pct)}% perdu en transit`,
  "radial.unreachableDetail": "cette galaxie est encore dans sa période de grâce",
  "rim.give": "Donner",
  "rim.rename": "Nommer",
  "rim.emote": "Émote",
  "rim.emoteShield": "Bouclier",
  "rim.emoteSwords": "Épées",
  "rim.emoteAngry": "Fâché",
  "rim.emoteLaughing": "Rire",
  "rim.emoteQuestion": "Question",
  "rim.emoteExclamation": "Alerte",
  "rim.emoteSkull": "Crâne",
  "rim.emoteBrain": "Cerveau",
  "rim.emoteBomb": "Bombe",
  "radial.takesIt": "la conquiert",
  "radial.levelsUp": "la fait monter",
  "radial.needAtLeast": (f: Fmt, n: number) => `nécessite ≥${f.n(n)}`,
  "radial.nothingArrives": "rien n'arrive",
  "radial.set": "Définir",
  "radial.upgradeCost": (f: Fmt, held: number, cost: number) => `${f.n(held)} / ${f.n(cost)} sondes`,
  "radial.collapseCost": (f: Fmt, megaprobes: number, threshold: number) =>
    `${f.n(megaprobes)} / ${f.n(threshold)} mégasondes`,
  "radial.countingSuns": "comptage des soleils de cette galaxie en cours",
  "radial.collapseNeedsOwner": "seul le propriétaire peut effondrer",
  "radial.sunControl": (f: Fmt, friendly: number, required: number) =>
    `${f.n(friendly)} / ${f.n(required)} soleils`,

  // ── Écran d'entrée ──────────────────────────────────────────────────────────────
  "landing.play": "JOUER",
  "landing.retry": "RÉESSAYER",
  "landing.statusConnecting": "Connexion au serveur…",
  "landing.statusAccount": "Vérification de votre compte…",
  "landing.statusGalaxy": "Chargement de la galaxie…",
  "landing.statusEntering": "Entrée dans la galaxie…",
  "landing.tagline": "MMO de stratégie spatiale gratuit — conquérez la galaxie dans votre navigateur",
  "landing.connectFailed": "Impossible de se connecter. Le serveur peut être indisponible.",
  "landing.generatingWorld": "Génération de votre monde…",
  "attest.checking": "Vérification de votre navigateur…",
  "attest.challenge": "Confirmez que vous êtes humain pour continuer à jouer.",
  "attest.required": "Cela nécessite une vérification rapide du navigateur. Réessayez.",
  "attest.blocked": "La vérification du navigateur ne se termine pas, donc vos actions sont refusées. Si vous utilisez un bloqueur de scripts, autorisez challenges.cloudflare.com et rechargez.",
  "api.attest.unavailable": "Vérification du navigateur indisponible. Réessayez plus tard.",
  "api.attest.rejected": "Vérification du navigateur refusée.",
  "landing.login": "Se connecter",
  "landing.skipAsGuest": "Jouer en tant qu'invité",
  "landing.guestFailed": "Impossible de démarrer une session invité.",
  "landing.spawnTimedOut": "Le serveur n'a pas répondu. Réessayez.",
  "landing.guestNeedsAccount": "Ce navigateur bloque la vérification d'appareil dont le jeu invité a besoin. Créez un compte avec votre adresse pour jouer.",
  "landing.guestDeviceTaken": "Cet appareil a déjà un compte invité. Créez un compte avec votre adresse pour jouer.",
  "landing.guestNetworkLimit": "Trop de comptes invités ont été créés depuis ce réseau aujourd’hui. Créez un compte avec votre adresse pour jouer.",
  "landing.worldGenerating": "Le monde est encore en cours de génération. Réessayez dans un instant.",
  "landing.navHome": "Accueil",
  "landing.navHowToPlay": "Comment jouer",
  "landing.navStrategy": "Stratégie",
  "landing.navLeaderboard": "Classement",

  // ── Carte : modes et lecture du traînage ────────────────────────────────────────
  "rim.mapDefault": "Défaut",
  "rim.mapStrategic": "Tactique",
  "rim.mapLogistics": "Ravitail",
  "rim.noAuto": "SansAuto",
  "rim.clear": "Effacer",
  "rim.box": "Cadre",
  "rim.cursor": "Curseur",
  "canvas.cursorHelp": "Curseur de carte (M) : les flèches passent de corps en corps et lisent chacun",
  "rim.boxAdd": "Cadre+",

  "drag.auto": "AUTO",
  "drag.firesAt": (f: Fmt, threshold: number, unit: string) =>
    `tire à ${f.n(threshold)} ${unit}`,
  "drag.releaseOnTarget": "relâchez sur une cible",
  "drag.percentOfUnits": (f: Fmt, pct: number, count: number, unit: string) =>
    `${f.n(pct)}% · ${f.n(count)} ${unit}`,
  "drag.unitsAvailable": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} disponibles`,
  "drag.arrivesAs": (f: Fmt, count: number, unit: string) => `arrive comme ${f.n(count)} ${unit}`,
  "drag.upTo": (f: Fmt, count: number, unit: string) => `jusqu'à ${f.n(count)} ${unit}`,
  "drag.takesWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · la conquiert`,
  /** Held C on a friendly planet: the exact payload that buys it its next level. */
  "drag.levelsUpWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · la fait monter`,
  "drag.intergalactic": (f: Fmt, pct: number) =>
    `INTERGALACTIQUE - ${f.n(pct)}% perdu en transit`,
  "drag.unreachable": "INACCESSIBLE - cette galaxie est encore dans sa période de grâce",
  "drag.legend": "maintenez 0-9 pour envoyer ce %, C pour la conquérir ou la faire monter, ESPACE pour automatiser",
  "drag.legendTouch": "relâchez pour choisir le nombre; le cadran marque l'envoi qui la conquiert ou la fait monter, et a Auto",
  "drag.sourcesInRange": (f: Fmt, eligible: number, total: number, noun: string, time: string) =>
    `${f.n(eligible)} sur ${f.n(total)} ${noun}${time ? ` · ${time}` : ""}`,

  // ── Carte : notifications ──────────────────────────────────────────────────────
  "toast.autoRelayAt": (f: Fmt, threshold: number) =>
    `Relais automatique défini à ${f.n(threshold)} super-sondes.`,
  "toast.autoAttackAt": (f: Fmt, threshold: number) =>
    `Attaque automatique définie à ${f.n(threshold)} sondes.`,
  "toast.autoAttackCleared": (f: Fmt, count: number, noun: string) =>
    `Attaque automatique retirée de ${f.n(count)} ${noun}.`,
  "toast.autoAttackSetAt": (f: Fmt, count: number, noun: string, threshold: number, unit: string) =>
    `Attaque automatique définie sur ${f.n(count)} ${noun} à ${f.n(threshold)} ${unit}.`,
  "toast.rateLimited": (f: Fmt, seconds: number) =>
    `Trop d'actions à la fois. Les actions reprennent dans ${f.n(seconds)}s.`,
  "toast.smallSendsPaused": (f: Fmt, seconds: number) =>
    `Petits envois en pause. Les envois sous le minimum reprennent dans ${f.n(seconds)}s.`,
  "toast.smallSwarmsHeld": (f: Fmt, count: number, perSecond: number) =>
    `${f.n(count)} petits essaims retenus : la réserve de petits essaims est épuisée. Elle se recharge de ${f.n(perSecond)} par seconde.`,
  "toast.autoUpgradeSet": (f: Fmt, count: number, noun: string) =>
    `Auto-amélioration définie sur ${f.n(count)} ${noun}.`,
  "toast.autoUpgradeCleared": (f: Fmt, count: number, noun: string) =>
    `Auto-amélioration retirée de ${f.n(count)} ${noun}.`,
  "toast.gave": (f: Fmt, count: number, noun: string, name: string) =>
    `${f.n(count)} ${noun} donnés à ${name}.`,

  // ── Donner un corps à un membre du clan ────────────────────────────────────────
  "give.pickTitle": "Donner à",
  "give.noClanmates": "Vous êtes le seul membre de votre clan.",
  "give.confirmTitle": "Donner à un membre du clan",
  "give.confirmDetail": (f: Fmt, count: number, noun: string, name: string) =>
    `Remettre ${f.n(count)} ${noun} à ${name}. Les sondes et les niveaux sont conservés. Toute automatisation posée dessus est effacée, et seul ${name} peut les rendre.`,
  "give.confirm": "Donner",
  "rename.title": "Donner un nom",
  "rename.placeholder": "nom",
  "rename.hint": (f: Fmt, max: number) =>
    `Jusqu'à ${f.n(max)} caractères. Chaque nom est unique. Laissez vide pour retirer le nom.`,
  "rename.error.length": (f: Fmt, max: number) => `Un nom peut avoir au plus ${f.n(max)} caractères`,
  "rename.error.taken": "Ce nom est déjà pris",
  "rename.error.verify": "Vérifiez votre e-mail pour donner des noms",
  "rename.error.failed": "Impossible d'enregistrer le nom. Réessayez.",

  "flash.belowMegaprobeFloor": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% est en-dessous des ${f.n(floor)} super-sondes qu'une mégasonde coûte d'ici.`,
  "flash.belowSuperProbeFloor": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% est en-dessous des ${f.n(floor)} sondes qu'une super-sonde coûte d'ici.`,
  "flash.belowBorderSuperProbes": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% est en-dessous des ${f.n(floor)} super-sondes qui survivent à la frontière.`,
  "flash.belowBorderProbes": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% est en-dessous des ${f.n(floor)} sondes qui survivent à la frontière.`,
  "flash.unreachableGalaxy":
    "Cette galaxie est encore dans sa période de grâce. Sa frontière détruit tout ce que vous envoyez.",
  "flash.cannotTake": (f: Fmt, count: number, unit: string) =>
    `besoin de ${f.n(count)} ${unit} pour la conquérir`,
  /** Held C on a friendly planet this source cannot fund a level for. Doubles as the
   *  drag readout line, so the release refuses with the wording the preview showed. */
  "flash.cannotLevelUp": (f: Fmt, count: number, unit: string) =>
    `besoin de ${f.n(count)} ${unit} pour son niveau suivant`,
  "flash.sunSwarmsTargets": "Les essaims de soleil ne rejoignent que les soleils et les trous noirs.",
  "flash.planetsCannotReachBlackHole":
    "Les planètes ne peuvent pas atteindre un trou noir. Envoyez depuis un soleil.",

  // ── Carte : barre de sélection ─────────────────────────────────────────────────
  "select.clearSelection": "Effacer la sélection",
  "select.upgrade": "Améliorer le niveau des planètes sélectionnées (seulement celles qui peuvent se l'offrir)",
  "select.enableAutoUpgrade": "Activer l'auto-amélioration sur les planètes sélectionnées",
  "select.disableAutoUpgrade": "Désactiver l'auto-amélioration sur les planètes sélectionnées",
  "select.removeAutoAttacks": "Retirer les attaques automatiques de la sélection",
  "select.give": "Donner les corps sélectionnés à un membre du clan",
  "canvas.boxSelectHelp":
    "Sélection par cadre : traînez l'espace vide pour choisir vos planètes (B), ou vos soleils ou trous noirs si le cadre ne contient aucune planète. Maintenez Maj pour ajouter à la sélection.",
  "canvas.boxSelectAddHelp":
    "Sélection par cadre, en ajoutant : chaque cadre s'ajoute à la sélection au lieu de la remplacer.",
  "rim.linesAll": "Lignes",
  "rim.linesSwarms": "Essaims",
  "rim.linesNone": "Masquées",
  "canvas.linesAllHelp": "Lignes : automatisations et essaims affichés. Cliquer masque les lignes d'automatisation.",
  "canvas.linesSwarmsHelp": "Lignes : seuls les essaims en vol sont affichés. Cliquer masque toutes les lignes.",
  "canvas.linesNoneHelp": "Lignes : masquées. Les essaims ne montrent que leur tête et leur nombre. Cliquer affiche toutes les lignes.",
  "canvas.tapTargetToSend": "appuyez sur une cible pour envoyer",
  "rim.zoomIn": "Zoom+",
  "rim.zoomOut": "Zoom-",
  "canvas.zoomInHelp": "Zoom avant (+). Maintenez pour continuer à zoomer.",
  "canvas.zoomOutHelp": "Zoom arrière (-). Maintenez pour continuer à zoomer.",
  "radial.baseUpgradeCost": (f: Fmt, held: number, cost: number) =>
    `${f.n(held)} / ${f.n(cost)} super-sondes`,
  "canvas.raiseBaseTitle": "Ériger une base ?",
  "canvas.raiseBaseDetail":
    "Cela place une base de niveau 1 à vous sur cette cellule. Cela ne coûte rien, ne contient pas de super-sondes et ne rapporte rien jusqu’à ce que vous l’approvisionniez. Tant qu’elle est vide, n’importe quel assaut ennemi peut la prendre.",
  "canvas.raiseBaseConfirm": "Ériger",
  "canvas.abandonBaseTitle": "Abandonner cette base ?",
  "canvas.abandonBaseDetailEmpty":
    "La base est retirée et sa case libérée. Vous pouvez en ériger une nouvelle tout de suite.",
  "canvas.abandonBaseDetailSupplied":
    "La base devient neutre et vous perdez ses super-sondes. Elle ne paie personne et disparaît une fois vide.",
  "canvas.abandonBaseConfirm": "Abandonner",
  "flash.raiseNoModifiers": "Ériger une base ne consomme aucune sonde. Relâchez sans maintenir de touche.",
  "canvas.collapseBlackHole": "Effondrer le trou noir",
  "canvas.collapseWarning": (f: Fmt, before: number, after: number) =>
    `Cela détruit toute la galaxie, chaque planète et chaque soleil, y compris les vôtres. Vous gagnez un niveau de prestige : chacun de vos soleils rapporte ${f.n(after)} énergie par minute au lieu de ${f.n(before)}, définitivement et partout. Chaque membre du clan qui tient un soleil dans cette galaxie gagne aussi un niveau.`,

  // ── Centre de commandement, le reste ────────────────────────────────────────────
  "cc.apply": "Appliquer",
  "cc.addFilter": "Ajouter un filtre",
  "cc.chooseFilterPlaceholder": "Choisir un filtre…",
  "cc.mapSelection": "Sélection de la carte",
  "cc.useMapSelection": "Utiliser la sélection de la carte",
  "cc.daysLeft": (f: Fmt, days: number) =>
    `${f.n(days)} ${f.plural(days, "jour", "jours")} restant`,
  "cc.haveCredits": (f: Fmt, credits: number) =>
    `Vous avez ${f.n(credits)} crédits. Achetez-en plus dans le panneau Personnaliser.`,
  "cc.rentBlurb": (
    f: Fmt,
    monthCredits: number,
    monthDays: number,
    dayCredits: number,
    dayDays: number,
  ) =>
    `Le Centre de commandement sélectionne les planètes, les soleils, les trous noirs et les bases par condition ` +
    `et applique une action à tous. ${f.n(monthCredits)} crédits pour ${f.n(monthDays)} jours, ` +
    `ou ${f.n(dayCredits)} crédits pour ${f.n(dayDays)} ${f.plural(dayDays, "jour", "jours")}. ` +
    `L'automatisation que vous définissez avec lui continue de fonctionner après l'expiration ` +
    `de l'abonnement.`,
  "cc.rentFor": (f: Fmt, credits: number, days: number) =>
    `Louer · ${f.n(credits)} crédits · ${f.n(days)} ${f.plural(days, "jour", "jours")}`,
  "cc.renewFor": (f: Fmt, credits: number, days: number) =>
    `Renouveler · ${f.n(credits)} crédits · ${f.n(days)} ${f.plural(days, "jour", "jours")}`,
  "cc.rentDetail": (f: Fmt, credits: number, days: number) =>
    `${f.n(credits)} crédits pour ${f.n(days)} ${f.plural(days, "jour", "jours")} d'accès au ` +
    `Centre de commandement.`,
  "cc.renewDetail": (f: Fmt, credits: number, days: number, daysLeft: number) =>
    `${f.n(credits)} crédits ajoute ${f.n(days)} ${f.plural(days, "jour", "jours")} aux ` +
    `${f.n(daysLeft)} qu'il vous reste.`,
  "cc.tally": (f: Fmt, matched: number, total: number, noun: string, changing: number) =>
    `${f.n(matched)} sur ${f.n(total)} ${noun} correspondant · ${f.n(changing)} changeront`,
  "cc.skippedBelowFloor": (f: Fmt, skipped: number) =>
    `${f.n(skipped)} ignoré : trop petit pour atterrir, ou retenu par la réserve de petits essaims`,
  "cc.countedFirst": (f: Fmt, limit: number, noun: string) =>
    `Seulement les premiers ${f.n(limit)} ${noun} comptabilisés; les totaux réels sont plus élevés.`,

  // ── Temps relatif ───────────────────────────────────────────────────────────────
  "time.justNow": "à l'instant",
  "time.minutesAgo": (f: Fmt, n: number) => `il y a ${f.n(n)}m`,
  "time.hoursAgo": (f: Fmt, n: number) => `il y a ${f.n(n)}h`,
  "time.daysAgo": (f: Fmt, n: number) => `il y a ${f.n(n)}j`,

  // ── Journal d'événements : titres ───────────────────────────────────────────────
  "log.title.attacked": "Planète attaquée",
  "log.title.base_raised": "Base érigée",
  "log.title.base_lost": "Base en sommeil",
  "log.title.base_expired": "Base retirée",
  "log.title.base_module": "Module construit",
  "log.built.refinery": "Raffinerie construite",
  "log.built.generator": "Amélioré en Générateur",
  "log.built.reactor": "Amélioré en Réacteur",
  "log.built.beacon": "Balise construite",
  "log.built.array": "Amélioré en Réseau",
  "log.built.projector": "Amélioré en Projecteur",
  "log.built.shipyard": "Chantier naval construit",
  "log.built.warpGate": "Amélioré en Portail de saut",
  "log.built.bastion": "Bastion construit",
  "log.built.citadel": "Amélioré en Citadelle",

  // Base modules: the Build panel
  "module.refinery": "Raffinerie",
  "module.generator": "Générateur",
  "module.reactor": "Réacteur",
  "module.beacon": "Balise",
  "module.array": "Réseau",
  "module.projector": "Projecteur",
  "module.shipyard": "Chantier naval",
  "module.warpGate": "Portail de saut",
  "module.bastion": "Bastion",
  "module.citadel": "Citadelle",
  "build.line.energy": "Énergie",
  "build.line.radius": "Rayon",
  "build.line.launch": "Lancement",
  "build.line.defence": "Défense",
  "build.title": (f: Fmt, name: string, level: number) => `${name}, niveau ${f.n(level)}`,
  "build.baseFallback": "Base",
  "build.slotsUsed": (f: Fmt, used: number, total: number) => `${f.n(used)} emplacements utilisés sur ${f.n(total)}`,
  "build.economy": (f: Fmt, burn: number, pay: number) => `Consomme ${f.n(burn)}, rapporte ${f.n(pay)} énergie par minute`,
  "build.nothing": "Rien de construit",
  "build.effect.energy": (f: Fmt, n: number) => `${f.n(n)} énergie par minute`,
  "build.effect.radius": (f: Fmt, r: number) => `Rayon technologique ${f.n(r)}`,
  "build.effect.shipyard": "Lance des super-sondes sur les soleils et les trous noirs",
  "build.effect.warpGate": "Les lancements peuvent sauter par n'importe quel portail de saut allié",
  "build.effect.defence": (f: Fmt, mult: number) => `La garnison compte x${f.n(mult)} contre les attaquants`,
  "build.action.build": (f: Fmt, step: string, slots: number) =>
    `Construire ${step} (${f.n(slots)} ${f.plural(slots, "emplacement", "emplacements")})`,
  "build.action.upgrade": (f: Fmt, step: string, delta: number) =>
    `Améliorer en ${step} (+${f.n(delta)} ${f.plural(delta, "emplacement", "emplacements")})`,
  "build.complete": "Complet",
  "build.reason.slots": (f: Fmt, missing: number, level: number) =>
    `Il manque ${f.n(missing)} ${f.plural(missing, "emplacement", "emplacements")}, améliorez la base au niveau ${f.n(level)}`,
  "build.reason.full": (f: Fmt, missing: number, max: number) =>
    `Il faut ${f.n(missing)} ${f.plural(missing, "emplacement", "emplacements")} de plus qu'une base de niveau ${f.n(max)} n'en a`,
  "build.reason.supply": "Ravitaillez d'abord la base",
  "build.confirmTitle": (_f: Fmt, step: string, name: string) => `Construire ${step} sur ${name} ?`,
  "build.confirmDetail": (f: Fmt, slots: number) =>
    `Occupe ${f.n(slots)} ${f.plural(slots, "emplacement", "emplacements")} au total et ne peut pas être retiré.`,
  "build.confirm": "Construire",
  "build.legacyNote": (f: Fmt, energy: number, radius: number) =>
    `Cette base suit les anciennes règles : ${f.n(energy)} énergie par minute, rayon ${f.n(radius)}. Construire le premier module la fait passer aux modules, tous les emplacements étant vides.`,

  // Clan markers
  "marker.title": "Marqueur de clan",
  "marker.attack": "Attaque",
  "marker.defend": "Défense",
  "marker.supply": "Ravitaillement",
  "marker.clear": "Effacer",
  "log.title.clan_marker": "Marqueur de clan",
  "log.clanMarker.attack": (_f: Fmt, name: string) => `${name} a marqué un corps céleste à attaquer`,
  "log.clanMarker.defend": (_f: Fmt, name: string) => `${name} a marqué un corps céleste à défendre`,
  "log.clanMarker.supply": (_f: Fmt, name: string) => `${name} a marqué un corps céleste à ravitailler`,
  "clan.markers": "Marqueurs",
  "clan.markersEmpty": "Aucun marqueur.",
  "clan.markerRow": (f: Fmt, kind: string, body: string, name: string, minutes: number) =>
    `${kind} : ${body}, posé par ${name}, ${f.n(minutes)} min restantes`,

  // Warp Gate jumps in the send dial
  "jump.label": "Sauter via",
  "jump.none": "Aucun, vol direct",
  "jump.gate": (_f: Fmt, gate: string, owner: string) => `${gate} (${owner})`,
  "jump.loss": (f: Fmt, pct: number) => `${f.n(pct)}% sont perdus pendant le saut`,
  "jump.lossToll": (f: Fmt, pct: number, toll: number) => `${f.n(pct)}% sont perdus pendant le saut, puis ${f.n(toll)}% à la frontière`,
  "logs.group.bases": "Bases",
  "log.baseRaised": "Base érigée",
  "log.baseLost": "La base n\u2019a plus de super-sondes et s\u2019est endormie",
  "log.baseExpired": "La base est restée vide trop longtemps et a été retirée",
  "log.capturedBase": "Base neutre prise",
  "log.gaveBase": (f: Fmt, count: string, name: string) => `${f.n(Number(count))} base(s) données à ${name}`,
  "log.receivedBase": (f: Fmt, count: string, name: string) => `${f.n(Number(count))} base(s) reçues de ${name}`,
  "log.title.conquered": "Planète conquise",
  "log.title.lost": "Planète perdue",
  "log.title.supported": "Planète soutenue",
  "log.title.incoming": "Attaque en route",
  "log.title.sun_attacked": "Soleil attaqué",
  "log.title.sun_conquered": "Soleil conquis",
  "log.title.sun_lost": "Soleil perdu",
  "log.title.sun_supported": "Soleil soutenu",
  "log.title.sun_incoming": "Attaque de soleil en route",
  "log.title.bh_attacked": "Trou noir attaqué",
  "log.title.bh_conquered": "Trou noir conquis",
  "log.title.bh_lost": "Trou noir perdu",
  "log.title.bh_supported": "Trou noir soutenu",
  "log.title.bh_incoming": "Attaque de trou noir en route",
  "log.title.bh_unstable": "Trou noir instable",
  "log.title.bh_collapsed": "Galaxie effondrée",
  "log.title.clan_invite": "Invitation de clan",
  "log.title.clan_joined": "Rejoint le clan",
  "log.title.clan_kicked": "Expulsé du clan",
  "log.title.gave": "Cédé",
  "log.title.received": "Reçu",
  "log.title.meteorite": "Météorite réclamée",
  "log.title.referral": "Invitation récompensée",
  "log.title.command": "Centre de commandement",
  "log.title.default": "Événement",

  // ── Journal d'événements : corps ────────────────────────────────────────────────
  "log.incoming": (f: Fmt, name: string, probes: string) =>
    `${name} a lancé ${f.n(+probes)} ${f.plural(+probes, "sonde", "sondes")}`,
  "log.sunIncoming": (f: Fmt, name: string, probes: string) =>
    `${name} a lancé ${f.n(+probes)} ${f.plural(+probes, "sonde", "sondes")} sur votre soleil`,
  "log.bhIncoming": (f: Fmt, name: string, probes: string) =>
    `${name} a lancé ${f.n(+probes)} ${f.plural(+probes, "super-sonde", "super-sondes")} sur le trou noir`,

  "log.sentProbes": (f: Fmt, name: string, n: string) =>
    `${name} a envoyé ${f.n(+n)} ${f.plural(+n, "sonde", "sondes")}`,
  "log.sentSuperProbes": (f: Fmt, name: string, n: string) =>
    `${name} a envoyé ${f.n(+n)} ${f.plural(+n, "super-sonde", "super-sondes")}`,
  "log.sentMegaprobes": (f: Fmt, name: string, n: string) =>
    `${name} a envoyé ${f.n(+n)} ${f.plural(+n, "mégasonde", "mégasondes")}`,

  "log.repeat": (f: Fmt, sentence: string, n: string) => `${sentence} (${f.n(+n)} fois)`,

  "log.takenFrom": (_f: Fmt, name: string) => `Pris à ${name}`,
  "log.lostTo": (_f: Fmt, name: string) => `Perdu face à ${name}`,
  "log.capturedNeutralPlanet": "Planète neutre capturée",
  "log.capturedNeutralSun": "Soleil neutre capturé avec des super-sondes",
  "log.capturedNeutralBlackHole": "Trou noir neutre capturé",
  "log.blackHoleUnstable": (f: Fmt, hours: string) =>
    `Consomme sa garnison. Il reste ${f.n(+hours)} ${f.plural(+hours, "heure", "heures")} au rythme actuel`,
  "log.blackHoleCollapsed": "La garnison est épuisée. La galaxie s'est effondrée et n'a payé personne",
  "log.collapsePrestige": (f: Fmt, rate: string) =>
    `+1 prestige. Chaque soleil que vous possédez rapporte maintenant ${f.n(+rate)} énergie par minute`,
  "log.sunConqueredFrom": (_f: Fmt, name: string) => `Conquis par des super-sondes de ${name}`,
  "log.sunLostTo": (_f: Fmt, name: string) => `Perdu face à une attaque de super-sondes de ${name}`,

  "log.meteorite": (f: Fmt, credits: string) =>
    `+${f.n(+credits)} ${f.plural(+credits, "crédit", "crédits")}`,
  "log.referral": (f: Fmt, name: string, energy: string, credits: string) =>
    `${name} a atteint ${f.n(+energy)} d'énergie. +${f.n(+credits)} ${f.plural(+credits, "crédit", "crédits")}`,

  "log.clanInvite": (_f: Fmt, clan: string, sender: string) => `${clan} — ${sender}`,
  "log.clanJoined": (_f: Fmt, joiner: string, clan: string) => `${joiner} — ${clan}`,
  "log.clanKicked": (_f: Fmt, clan: string, leader: string) => `${clan} — ${leader}`,

  // Une seule paire de types de journal couvre les trois corps, donc le corps est dans la
  // clé et non dans un argument : c'est le seul moyen pour que chaque langue place le nom
  // là où sa grammaire l'exige.
  "log.gavePlanet": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "planète", "planètes")} cédées à ${name}`,
  "log.receivedPlanet": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "planète", "planètes")} reçues de ${name}`,
  "log.gaveSun": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "soleil", "soleils")} cédés à ${name}`,
  "log.receivedSun": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "soleil", "soleils")} reçus de ${name}`,
  "log.gaveBlackHole": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "trou noir", "trous noirs")} cédés à ${name}`,
  "log.receivedBlackHole": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "trou noir", "trous noirs")} reçus de ${name}`,

  "log.command": (f: Fmt, subject: string, changed: string, matched: string) =>
    `${f.n(+changed)} ${subjectNoun(f, subject, +changed)} changé sur ${f.n(+matched)} correspondant`,
  "log.commandSkipped": (
    f: Fmt,
    subject: string,
    changed: string,
    matched: string,
    skipped: string,
  ) =>
    `${f.n(+changed)} ${subjectNoun(f, subject, +changed)} changé sur ${f.n(+matched)} correspondant, ${f.n(+skipped)} ignoré car trop petit ou retenu`,
  "log.commandOutOfCpu": (
    f: Fmt,
    subject: string,
    changed: string,
    matched: string,
    skipped?: string,
  ) =>
    `${fr["log.command"](f, subject, changed, matched)}, arrêté faute de CPU${skipped && +skipped > 0 ? `, ${f.n(+skipped)} ignoré car trop petit ou retenu` : ""}`,

  // ── Actions refusées et confirmations ─────────────────────────────────────────────
  "common.cannotUndo": "Je comprends que cette action est irréversible.",
  "fail.clanCreate": "Impossible de créer le clan. Le nom est peut-être déjà pris.",
  "fail.clanLeave": "Impossible de quitter le clan.",
  "fail.clanDisband": "Impossible de dissoudre le clan.",
  "fail.clanJoin": (f: Fmt, max: number) =>
    `Impossible de rejoindre le clan. Un clan compte au plus ${f.n(max)} membres, et celui-ci est peut-être complet.`,
  "fail.skipTutorial": "Impossible de passer le tutoriel.",
  "fail.clanDecline": "Impossible de refuser l'invitation.",
  "fail.clanInvite": "Invitation refusée. Le clan est peut-être complet, ou le joueur est déjà invité ou dans un clan.",
  "fail.clanWithdraw": "Impossible d'annuler l'invitation.",
  "fail.clanRole": "Impossible de changer le rôle.",
  "fail.clanKick": "Impossible de retirer le joueur du clan.",
  "fail.chatSend": "Message non envoyé.",
  "fail.chatTooFast": "Envoi trop rapide. Attendez quelques secondes.",
  "fail.chatDuplicate": "Vous venez d'envoyer ce message.",
  "fail.cosmetic": "Impossible d'appliquer la modification.",
  "fail.emote": "Émote refusée.",
  "fail.purchase": "Achat refusé. Aucun crédit n'a été dépensé.",
  "fail.checkout": "Impossible d'ouvrir le paiement. Réessayez.",
  "fail.techUpgrade": "Amélioration refusée. Aucune énergie n'a été dépensée.",
  "fail.techReset": "Réinitialisation refusée. Aucun crédit n'a été dépensé.",
  "fail.setting": "Impossible d'enregistrer le réglage.",
  "fail.upgrade": "Amélioration refusée.",
  "fail.abandon": "Abandon refusé.",
  "fail.build": "Construction refusée.",
  "fail.jump": "Saut refusé.",
  "fail.send": "Envoi refusé.",
  "fail.marker": "Marqueur refusé.",
  "fail.collapse": "Effondrement refusé. Rien n'a été détruit.",
  "fail.give": "Transfert refusé. Rien n'a changé de mains.",
  "fail.rent": "Achat du Centre de commandement refusé. Aucun crédit n'a été dépensé.",
  "fail.boost": "Achat du boost refusé. Aucun crédit n'a été dépensé.",
  "fail.presetDelete": (_f: Fmt, name: string) => `Impossible de supprimer « ${name} ».`,
  "confirm.disbandTitle": "Dissoudre le clan",
  "confirm.disbandDetail": (_f: Fmt, name: string) => `${name} est supprimé avec ses invitations en attente, et tous les membres le quittent. Les soleils tenus avec d'anciens membres sont réévalués et peuvent changer de mains.`,
  "confirm.leaveTitle": "Quitter le clan",
  "confirm.leaveDetail": (_f: Fmt, name: string) => `Vous quittez ${name}. Pour revenir, il faut une nouvelle invitation. Les soleils tenus avec ses membres sont réévalués et peuvent changer de mains.`,
  "confirm.kickTitle": (_f: Fmt, name: string) => `Exclure ${name} du clan`,
  "confirm.kickDetail": "Il faudra une nouvelle invitation pour revenir. Les soleils tenus en commun sont réévalués et peuvent changer de mains.",
  "confirm.presetDeleteDetail": "Le préréglage et sa programmation sont supprimés.",
  "common.delete": "Supprimer",

  // ── Raisons des boutons désactivés ────────────────────────────────────────────────
  "skins.notEnoughCredits": (f: Fmt, price: number, have: number) => `Nécessite ${f.n(price)} crédits. Vous en avez ${f.n(have)}.`,

  // ── Problèmes de notifications push ───────────────────────────────────────────────
  "logs.pushDenied": "Les notifications de ce site sont bloquées dans les réglages du navigateur.",
  "logs.pushFailed": "Impossible d'activer les notifications. Réessayez.",

  // ── Résultat du Centre de commandement ────────────────────────────────────────────
  "cc.ran": (_f: Fmt, action: string) => `"${action}" a été exécuté. Ce qui a changé se trouve dans Logs.`,
  "cc.runFailed": (_f: Fmt, action: string) => `"${action}" a été refusé. Rien n'a changé et aucun CPU n'a été dépensé.`,

  // ── Nouvelles clés ────────────────────────────────────────────────────────────────
  "select.count": (f: Fmt, n: number, noun: string) => `${f.n(n)} ${noun} sélectionnés`,
  "canvas.mapModeTitle": (_f: Fmt, label: string) => `Carte : ${label}`,
  "clan.sentInvites": "Invitations envoyées",
  "clan.full": (f: Fmt, max: number) => `Le clan est complet (${f.n(max)} membres).`,
  "installPrompt.dontShow": "Ne plus afficher",
  "shortcuts.title": "Clavier et souris",
  "shortcuts.open": "Touches",
  "shortcuts.pan": "WASD, ou les flèches en dehors du mode curseur de carte : déplacer la caméra",
  "shortcuts.zoom": "Plus et moins, ou molette : zoomer",
  "shortcuts.box": "B : activer ou désactiver la sélection par cadre. Maj en traînant ajoute à la sélection",
  "shortcuts.ctrlDrag": "Ctrl ou Cmd et traîner : cadre sans activer le mode, ajoute toujours",
  "shortcuts.digits": "0 à 9 en traînant un lancement : envoyer de 10% à 90%, 0 envoie tout",
  "shortcuts.exact": "C en traînant un lancement : envoyer juste ce qu'il faut pour prendre la cible ou la faire monter de niveau",
  "shortcuts.space": "Espace en traînant un lancement : définir une automatisation au lieu de lancer une fois",
  "shortcuts.escape": "Échap : fermer le dialogue, le panneau ou le menu du dessus, puis effacer la sélection",
  "shortcuts.enemy": "Clic sur un corps ennemi : ouvre la fiche de son propriétaire",
  "shortcuts.help": "? : afficher cette liste",
  "shortcuts.mapFocus": "M, Tab ou le bouton Curseur : activer ou désactiver le mode curseur de carte. Les flèches passent alors de corps en corps et lisent chacun",
  "shortcuts.mapShift": "Maj et une flèche sur la carte : ne passer qu'aux corps du même propriétaire que celui-ci",
  "shortcuts.mapPages": "Page préc. et Page suiv. sur la carte : parcourir vos propres corps. Origine passe au plus fort",
  "shortcuts.mapInfo": "R sur la carte : ce qui se trouve autour, par direction. L : où ceci se trouve dans la galaxie. I : attaques entrantes",
  "shortcuts.mapSend": "Espace en mode curseur de carte : ajouter le corps à la sélection ou l'en retirer. Entrée : fait ce que ferait un tap à cet endroit, ce qui envoie la sélection quand il y en a une",
  "a11y.mapRole": "carte de la galaxie",
  "a11y.mapCursorLabel": "Carte de la galaxie. Appuyez sur M pour le curseur de carte : les flèches passent d'un corps à l'autre, R lit ce qui se trouve autour, L où vous êtes, I les attaques entrantes. Espace sélectionne, Entrée agit. Le point d'interrogation liste toutes les touches.",
  "cursor.on": "Curseur de carte activé.",
  "cursor.off": "Curseur de carte désactivé.",
  "cursor.empty": "Rien de chargé ici pour l'instant. Essayez une flèche ou Origine.",
  "cursor.dir.n": "le nord",
  "cursor.dir.ne": "le nord-est",
  "cursor.dir.e": "l'est",
  "cursor.dir.se": "le sud-est",
  "cursor.dir.s": "le sud",
  "cursor.dir.sw": "le sud-ouest",
  "cursor.dir.w": "l'ouest",
  "cursor.dir.nw": "le nord-ouest",
  "cursor.rel.self": "à vous",
  "cursor.rel.ally": "allié",
  "cursor.rel.enemy": "ennemi",
  "cursor.rel.neutral": "neutre",
  "cursor.bodyHead": (_f: Fmt, relation: string, kind: string) => `${kind} (${relation})`,
  "cursor.level": (f: Fmt, level: number) => `niveau ${f.n(level)}`,
  "cursor.owner": (_f: Fmt, name: string) => `propriétaire ${name}`,
  "cursor.step": (f: Fmt, dir: string, cells: number, body: string) =>
    `${dir}, ${f.n(cells)} ${f.plural(cells, "case", "cases")} : ${body}`,
  "cursor.nothing": (_f: Fmt, dir: string) => `Rien de chargé vers ${dir}. La vue se déplace vers ${dir}.`,
  "cursor.noOwn": "Vous ne possédez rien sur la carte.",
  "cursor.radarHead": (f: Fmt, radius: number) => `Dans un rayon de ${f.n(radius)} cases`,
  "cursor.radarEmpty": (f: Fmt, radius: number) => `Rien de chargé dans un rayon de ${f.n(radius)} cases.`,
  "cursor.radarSector": (f: Fmt, dir: string, counts: string, nearest: number) =>
    `${dir} : ${counts}, le plus proche à ${f.n(nearest)} ${f.plural(nearest, "case", "cases")}`,
  "cursor.radar.self": (f: Fmt, n: number) => `${f.n(n)} à vous`,
  "cursor.radar.ally": (f: Fmt, n: number) => `${f.n(n)} alliés`,
  "cursor.radar.enemy": (f: Fmt, n: number) => `${f.n(n)} ennemis`,
  "cursor.radar.neutral": (f: Fmt, n: number) => `${f.n(n)} neutres`,
  "cursor.whereGalaxy": (f: Fmt, cells: number, dir: string, galaxy: bigint, toEdge: number) =>
    `Galaxie ${f.n(galaxy)}, à ${f.n(cells)} cases de son centre vers ${dir}, ${f.n(toEdge)} cases avant son bord`,
  "cursor.whereCentre": (f: Fmt, galaxy: bigint, toEdge: number) =>
    `Le centre de la galaxie ${f.n(galaxy)}, à ${f.n(toEdge)} cases de son bord`,
  "cursor.whereDeep": (f: Fmt, galaxy: bigint, toEdge: number, dir: string) =>
    `Espace profond. Le bord de la galaxie ${f.n(galaxy)} est à ${f.n(toEdge)} cases, vers ${dir}`,
  "cursor.whereNowhere": "Espace profond, aucune galaxie chargée",
  "cursor.nearestOwn": (f: Fmt, cells: number, dir: string) =>
    `Votre corps le plus proche est à ${f.n(cells)} ${f.plural(cells, "case", "cases")}, vers ${dir}`,
  "cursor.incoming": (f: Fmt, n: number) => `${f.n(n)} ${f.plural(n, "essaim ennemi", "essaims ennemis")} en route`,
  "cursor.incomingOne": (f: Fmt, probes: number, dir: string, seconds: number, target: string) =>
    `${f.n(probes)} depuis ${dir}, arrivée dans ${f.duration(seconds * 1000)}${target ? ` à ${target}` : ""}`,
  "cursor.incomingNone": "Aucun essaim ennemi en route.",
  "cursor.cannotSend": "La sélection ne peut pas envoyer ici.",
  "cursor.outOfRange": "Hors de portée de la sélection.",
  "cursor.sendTime": (_f: Fmt, time: string) => `Un envoi prend ${time}`,
  "cursor.changedHands": (_f: Fmt, body: string) => `A changé de mains : ${body}`,
  "cursor.selection": (f: Fmt, n: number) => `${f.n(n)} sélectionnés`,
  "cursor.cannotSelect": "Ce corps ne peut pas être sélectionné.",
  "cursor.noMenu": "Ce corps n'a pas de menu.",

  // ── Découvrabilité ────────────────────────────────────────────────────────────────
  "skins.previewing": "Aperçu seulement. Rien n'est acheté ni équipé tant que vous n'appuyez pas sur un bouton.",
  "common.previousPage": "Page précédente",
  "common.nextPage": "Page suivante",

  // ── Noms des cosmétiques ──────────────────────────────────────────────────────────
  "skins.none": "Aucun",

  // ── Cadran d'attaque ──────────────────────────────────────────────────────────────
  "radial.send": "Envoyer",
  "radial.clearAutoTitle": "Supprimer l'automatisation",
  "radial.clearAutoDetail": "Les sources cessent d'envoyer d'elles-mêmes vers cette cible. Vous pouvez la redéfinir depuis le cadran.",

  // ── Gestes tactiles ───────────────────────────────────────────────────────────────
  "drop.cometFromSun": "Les essaims de soleil n'atteignent pas une comète. Envoyez depuis une planète.",
  "drop.blackHoleFromPlanet": "Les planètes n'atteignent pas un trou noir. Envoyez depuis un soleil.",
  "drop.baseFromSun": "Les essaims de soleil n'atteignent pas une base. Envoyez depuis une planète.",
  "drop.planetFromSun": "Les essaims de soleil n'atteignent que les soleils et les trous noirs.",
  "drop.planetFromBase": "Un chantier naval n'atteint que les soleils, les trous noirs et les portails de saut alliés.",
  "toast.zoomInToLaunch": "Zoomez pour lancer. À ce niveau de dézoom, glisser déplace la carte.",
  "toast.tapTargetToSend": "Touchez la planète où envoyer les sondes. Touchez de nouveau cette planète pour annuler.",
  "radial.reinforce": "Renforcer",
  "canvas.tapToEditSelection": "glissez pour envoyer, touchez les vôtres pour ajouter ou retirer",

  // ── Raisons tactiles ──────────────────────────────────────────────────────────────
  "select.allMaxed": "Toutes les planètes sélectionnées sont au niveau maximal, il n'y a rien à automatiser.",
  "select.noAutoToClear": "Aucun corps sélectionné n'a d'automatisation à supprimer.",
  "logs.showOnMap": "Afficher sur la carte",

  // ── Raisons du cadran ─────────────────────────────────────────────────────────────
  "radial.autoUnreachable": "Pas encore d'automatisation vers cette cible : sa galaxie est encore en période de grâce.",

  // ── Accessibilité et jeu au clavier ────────────────────────────────────────────────
  "a11y.withUnread": (_f: Fmt, name: string) => `${name}, non lu`,
  "a11y.guestAccount": (_f: Fmt, name: string) => `${name}, compte invité`,
  "a11y.mainNav": "Principal",
  "a11y.mapLabel": "Carte de la galaxie. Utilisez le panneau Focus (F) pour agir sur vos planètes et soleils au clavier.",
  "a11y.skipToFocus": "Aller au panneau Focus",
  "a11y.rank": "Rang",
  "a11y.you": "(vous)",
  "a11y.done": "fait",
  "a11y.bodyMenu": (_f: Fmt, kind: string) => `menu ${kind}`,
  "a11y.sortedAsc": "trié croissant",
  "a11y.sortedDesc": "trié décroissant",
  "a11y.dialSendLabel": "Sondes à envoyer",
  "a11y.dialThresholdLabel": "Seuil d'automatisation",
  "a11y.dialThreshold": (f: Fmt, value: number, unit: string) => `${f.n(value)} ${unit}`,
  "a11y.dialExact": (f: Fmt, label: string, probes: number) => `${label} : ${f.n(probes)} sondes`,
  "a11y.dialNothing": (f: Fmt, percent: number) => `${f.n(percent)}%, rien n'arrive`,
  "a11y.dialPercent": (f: Fmt, percent: number, sent: number, arriving: number, time: string) =>
    `${f.n(percent)}%, envoie ${f.n(sent)}, environ ${f.n(arriving)} arrivent${time ? `, ${time} de trajet` : ""}`,
  "a11y.announceEvents": "Lire les événements du jeu pour les lecteurs d'écran",
  "focus.actions": "Actions",
  "focus.actionsFor": (_f: Fmt, body: string) => `Actions pour ${body}`,
  "focus.targets": "Cibles",
  "focus.targetsFor": (_f: Fmt, body: string) => `Cibles pour ${body}`,
  "focus.selectBody": (_f: Fmt, body: string) => `Sélectionner ${body}`,
  "focus.selectAll": (_f: Fmt, count: string, noun: string) => `Tout sélectionner dans le filtre : ${count} ${noun}`,
  "focus.deselectAll": (_f: Fmt, count: string, noun: string) => `Tout désélectionner dans le filtre : ${count} ${noun}`,
  "focus.showOnMap": (_f: Fmt, body: string) => `${body}, afficher sur la carte`,
  "focus.filters": "Filtre",
  "focus.filters.active": "Filtre (actif)",
  "focus.filter.search": "ID ou nom",
  "focus.filter.minProbes": "Au moins sondes",
  "focus.filter.minLevel": "Niveau à partir de",
  "focus.filter.maxLevel": "Niveau jusqu'à",
  "focus.filter.galaxy": "Galaxie",
  "focus.filter.galaxyAny": "N'importe lequel",
  "focus.filter.galaxyN": (_f: Fmt, id: string) => `Galaxie ${id}`,
  "focus.filter.auto": "Automatisation",
  "focus.filter.clear": "Effacer les filtres",
  "focus.auto.any": "N'importe lequel",
  "focus.auto.upgradeOn": "Auto-amélioration activée",
  "focus.auto.upgradeOff": "Auto-amélioration désactivée",
  "focus.auto.attackOn": "Attaque automatique activée",
  "focus.auto.attackOff": "Attaque automatique désactivée",
  "focus.auto.relayOn": "Relais activé",
  "focus.auto.relayOff": "Relais désactivé",
  "focus.count": (_f: Fmt, shown: string, total: string, noun: string) => `${shown} sur ${total} ${noun}`,
  "focus.col.distance": "Dist.",
  "focus.bodies.noMatch": "Rien ne correspond au filtre.",
  "focus.targets.note": "Cibles près de ce corps qui se sont chargées sur la carte, plus proches d'abord.",
  "focus.targets.empty": "Rien à portée ne s'est chargé encore.",
  "focus.targets.heading": "Cibles",
  "focus.targets.count": (_f: Fmt, n: string) => `${n} cibles listées`,
  "focus.rel.self": (_f: Fmt, kind: string) => `Votre ${kind}`,
  "focus.rel.ally": (_f: Fmt, kind: string) => `${kind} du clan`,
  "focus.rel.enemy": (_f: Fmt, kind: string) => `${kind} ennemi`,
  "focus.rel.neutral": (_f: Fmt, kind: string) => `${kind} neutre`,
  "focus.target.garrison": (f: Fmt, probes: number) => `${f.n(probes)} sondes`,
  "focus.target.distance": (f: Fmt, cells: number) => `à ${f.n(cells)} cases`,
  "focus.target.travel": (_f: Fmt, time: string) => `${time} de trajet`,
  "focus.target.toll": (f: Fmt, pct: number) => `${f.n(pct)}% perdus à la frontière`,
  "focus.target.outOfRange": "hors de portée",
  "focus.target.takesIt": (f: Fmt, probes: number) => `${f.n(probes)} sondes suffisent à la prendre`,
  "focus.target.levelsUp": (f: Fmt, probes: number) => `${f.n(probes)} sondes la font monter de niveau`,
  "focus.target.send": "Envoyer…",
  "focus.target.sendTo": (_f: Fmt, target: string) => `Envoyer à ${target}`,

  // ── Modération ────────────────────────────────────────────────────────────────────
  "panel.moderation": "Modération",
  "mod.section": "Modération",
  "mod.badge": "Mod",
  "mod.action": "Action",
  "mod.duration": "Durée",
  "mod.reason": "Motif (obligatoire)",
  "mod.needsSecond": "Nécessite un second modérateur. L'action s'exécute dès qu'un autre modérateur l'approuve.",
  "mod.propose": "Proposer",
  "mod.apply": "Appliquer",
  "mod.proposed": "Proposition envoyée. Elle s'exécute dès qu'un autre modérateur l'approuve.",
  "mod.done": "Fait.",
  "mod.failed": "L'action de modération a échoué.",
  "mod.removeDetail": "Tout ce que possède ce joueur devient neutre, ses automatisations et son appartenance au clan disparaissent, et il est banni définitivement, tout comme son adresse e-mail et son appareil.",
  "mod.resetAutomationsDetail": "Supprime toutes les automatisations de relais et d'amélioration de ce joueur et déprogramme ses préréglages du Centre de commandement.",
  "mod.kind.warn": "Avertir",
  "mod.kind.deleteChat": "Supprimer le message",
  "mod.kind.resetName": "Réinitialiser le nom",
  "mod.kind.mute": "Rendre muet",
  "mod.kind.unmute": "Lever le mutisme",
  "mod.kind.ban": "Bannir",
  "mod.kind.liftBan": "Lever le bannissement",
  "mod.kind.resetAutomations": "Réinitialiser les automatisations",
  "mod.kind.remove": "Retirer du jeu",
  "mod.kind.grant": "Nommé modérateur",
  "mod.kind.revoke": "N'est plus modérateur",
  "mod.kind.dismissReports": "Signalements classés",
  "mod.kind.unknown": "Action inconnue",
  "mod.proposals": "En attente d'un second modérateur",
  "mod.noProposals": "Rien en attente.",
  "mod.proposedBy": (_f: Fmt, name: string) => `Proposé par ${name}`,
  "mod.withdraw": "Retirer",
  "mod.approve": "Approuver",
  "mod.log": "Journal de modération",
  "mod.noLog": "Aucune action de modération pour l'instant.",
  "mod.by": (_f: Fmt, name: string) => `par ${name}`,
  "mod.byTwo": (_f: Fmt, name: string, approver: string) => `par ${name}, approuvé par ${approver}`,
  "mod.owner": "le propriétaire",
  "mod.delete": "Supprimer",
  "mod.deleteTitle": "Supprimer ce message ?",
  "mod.chatDeleteReason": "Règles du chat",
  "ban.title": "Vous êtes banni",
  "ban.permanent": "Vous avez été retiré du jeu.",
  "ban.until": (_f: Fmt, left: string) => `Votre bannissement se termine dans ${left}.`,
  "ban.device": "Ce compte ou cet appareil ne peut plus jouer.",
  "ban.reason": (_f: Fmt, reason: string) => `Motif : ${reason}`,
  "ban.automationsRun": "Vos automatisations continuent de tourner pendant votre bannissement.",
  "warning.title": "Avertissement d'un modérateur",
  "warning.dismiss": "Compris",
  "player.removed": "Retiré du jeu",
  "player.bannedFor": (_f: Fmt, left: string) => `Banni, se termine dans ${left}`,
  "player.mutedFor": (_f: Fmt, left: string) => `Muet, se termine dans ${left}`,
  "chat.muted": (_f: Fmt, left: string) => `Vous êtes muet. Se termine dans ${left}.`,
  "fail.chatMuted": "Vous êtes muet et ne pouvez pas écrire dans le chat.",
  "fail.banned": "Vous êtes banni.",
  "mod.reports": "Signalements",
  "mod.noReports": "Aucun signalement ouvert.",
  "mod.reportCount": (f: Fmt, n: number) => f.plural(n, `${f.n(n)} signalement`, `${f.n(n)} signalements`),
  "mod.openCard": "Ouvrir la fiche",
  "mod.dismiss": "Classer",
  "mod.dismissReason": "Examiné, aucune action",
  "report.button": "Signaler",
  "report.title": (_f: Fmt, name: string) => `Signaler ${name}`,
  "report.detail": "Seuls les modérateurs voient les signalements. Il est clos dès qu'un modérateur agit contre ce joueur ou le classe.",
  "report.category": "Motif",
  "report.text": "Que s'est-il passé ? (facultatif)",
  "report.send": "Envoyer le signalement",
  "report.sent": "Signalement envoyé aux modérateurs.",
  "report.failed": "Le signalement n'a pas pu être envoyé.",
  "report.already": "Vous avez déjà signalé ce joueur.",
  "report.cat.cheating": "Triche ou bots",
  "report.cat.chat": "Chat abusif",
  "report.cat.name": "Nom offensant",
  "report.cat.griefing": "Harcèlement (griefing)",
  "report.cat.other": "Autre",
  "report.cat.automatic": "Automatique : limite de fréquence",

  // ── Titre de la page ──────────────────────────────────────────────────────────────
  "a11y.pageTitle": "Jouer à Swarm MMO",
};

/** Le nom que le résumé du Centre de commandement compte. */
function subjectNoun(f: Fmt, subject: string, count: number): string {
  if (subject === "sun") return fr["noun.sun"](f, count);
  if (subject === "blackhole") return fr["noun.blackhole"](f, count);
  if (subject === "base") return fr["noun.base"](f, count);
  return fr["noun.planet"](f, count);
}
