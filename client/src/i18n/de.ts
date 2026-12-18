// Die deutsche Fassung des Katalogs.
//
// Getippt als `Catalog`, also meldet der Compiler jeden fehlenden und jeden erfundenen
// Schlüssel. Die englische Fassung in en.ts ist das Schema; hier steht nur die Sprache.
//
// Rechtschreibung: "ss" statt "ß" durchgehend, was in der Schweiz Norm und in Deutschland
// lesbar ist. Zahlen formatiert de-DE, gruppiert also mit einem Punkt (1.000), siehe
// BCP47 in locale.ts.
//
// Wie in en.ts: kein React, kein window. client/server.ts lädt diese Datei in Node, um
// Push-Benachrichtigungen zu bauen.
import { MAX_LEVEL } from "../constants.js";
import type { Fmt } from "./format.js";
import type { Catalog } from "./types.js";

export const de: Catalog = {
  // ── Substantive ────────────────────────────────────────────────────────────────
  "noun.planet": (f: Fmt, n: number) => f.plural(n, "Planet", "Planeten"),
  "noun.sun": (f: Fmt, n: number) => f.plural(n, "Sonne", "Sonnen"),
  "noun.blackhole": (f: Fmt, n: number) => f.plural(n, "Schwarzes Loch", "Schwarze Löcher"),
  "noun.base": (f: Fmt, n: number) => f.plural(n, "Basis", "Basen"),
  "noun.comet": (f: Fmt, n: number) => f.plural(n, "Meteorit", "Meteoriten"),
  "noun.probe": (f: Fmt, n: number) => f.plural(n, "Sonde", "Sonden"),
  "noun.superProbe": (f: Fmt, n: number) => f.plural(n, "Supersonde", "Supersonden"),
  "noun.megaprobe": (f: Fmt, n: number) => f.plural(n, "Megasonde", "Megasonden"),
  "noun.credit": (f: Fmt, n: number) => f.plural(n, "Credit", "Credits"),
  "noun.member": (f: Fmt, n: number) => f.plural(n, "Mitglied", "Mitglieder"),

  // ── Beschriftungen auf dem Knopfrand ───────────────────────────────────────────
  // Höchstens neun Zeichen, ein Wort: die Beschriftung folgt dem unteren Rand eines
  // runden Knopfes und bricht weder um noch wird sie abgeschnitten. i18n.test.ts prüft
  // das für jede Sprache. Darum "Befehle" und nicht "Kommandozentrale".
  "rim.help": "Hilfe",
  "rim.focus": "Fokus",
  "rim.ranks": "Rangliste",
  "rim.clan": "Clan",
  "rim.tech": "Technik",
  "rim.command": "Befehle",
  "rim.skins": "Anpassen",
  "rim.logs": "Verlauf",
  "rim.chat": "Chat",
  "rim.account": "Konto",

  // ── Tooltips auf denselben Knöpfen ─────────────────────────────────────────────
  // Nicht längenbeschränkt, dürfen also mehr sagen als der Rand.
  "topbar.help": "Spielanleitung",
  "topbar.focus": "Fokus",
  "topbar.ranks": "Rangliste",
  "topbar.clan": "Clan",
  "topbar.tech": "Technologie-Upgrades",
  "topbar.command": "Kommandozentrale",
  "topbar.skins": "Anpassen",
  "topbar.logs": "Ereignisse",
  "topbar.chat": "Chat",
  "topbar.account": "Konto",

  // ── Paneltitel ─────────────────────────────────────────────────────────────────
  "panel.logs": "Ereignisse",
  "panel.chat": "Chat",
  "logs.empty": "Noch keine Ereignisse",
  "logs.push": "Push-Benachrichtigungen",
  "logs.subscriptions": "Abonnements",
  "logs.group.planets": "Planeten",
  "logs.group.suns": "Sonnen",
  "logs.group.blackHoles": "Schwarze Löcher",
  "logs.group.clan": "Clan",
  "logs.group.other": "Sonstiges",

  // ── Fokus-Panel ──────────────────────────────────────────────────────────────
  "panel.focus": "Fokus",
  "focus.quickFocus": "Schnellfokus",
  "focus.section.bodies": "Meine Körper",
  "focus.section.movements": "Bewegungen",
  "focus.bodies.empty": "Noch keine Körper",
  "focus.movements.empty": "Noch nichts unterwegs",
  "focus.col.eta": "Ankunft",
  "focus.movement.attack": "Angriffe",
  "focus.movement.move": "Bewegung",
  "focus.movement.support": "Unterstützung",
  "focus.movement.incomingSupport": "Eingehende Unterstützung",
  "focus.movement.incomingAttack": "Eingehende Angriffe",
  "focus.tab.comet": "Meteoriten",

  // ── Kommandozentrale ───────────────────────────────────────────────────────────
  "cc.subject.planet": "Planeten",
  "cc.subject.sun": "Sonnen",
  "cc.subject.blackhole": "Schwarze Löcher",
  "cc.subject.base": "Basen",

  "cc.filter.probes_gt.planet": "Sonden >",
  "cc.filter.probes_gt.sun": "Supersonden >",
  "cc.filter.probes_gt.blackhole": "Megasonden >",
  "cc.filter.probes_gt.base": "Supersonden >",
  "cc.filter.probes_gt.operand0": "mehr als",
  "cc.filter.probes_lt.planet": "Sonden <",
  "cc.filter.probes_lt.sun": "Supersonden <",
  "cc.filter.probes_lt.blackhole": "Megasonden <",
  "cc.filter.probes_lt.base": "Supersonden <",
  "cc.filter.probes_lt.operand0": "weniger als",
  "cc.filter.in_galaxy": "in Galaxie",
  "cc.filter.in_galaxy.operand0": "Galaxie",
  "cc.filter.within_radius": "innerhalb eines Abstands zu einem Punkt",
  "cc.filter.within_radius.operand0": "Zentrum x",
  "cc.filter.within_radius.operand1": "Zentrum y",
  "cc.filter.within_radius.operand2": "Abstand",
  "cc.filter.within_radius.unit2": "Rastereinheiten",
  "cc.filter.level_gt": "Stufe >",
  "cc.filter.level_gt.operand0": "über",
  "cc.filter.level_lt": "Stufe <",
  "cc.filter.level_lt.operand0": "unter",
  "cc.filter.level_eq": "Stufe =",
  "cc.filter.level_eq.operand0": "genau",
  "cc.filter.max_level": (_f: Fmt) => `auf Höchststufe (${MAX_LEVEL})`,
  "cc.filter.not_max_level": "unter der Höchststufe",
  "cc.filter.can_upgrade": "kann sein Upgrade bezahlen",
  "cc.filter.has_upgrade_auto": "hat Auto-Upgrade",
  "cc.filter.no_upgrade_auto": "hat kein Auto-Upgrade",
  "cc.filter.has_attack_auto.planet": "hat Sonden-Automatik",
  "cc.filter.has_attack_auto.sun": "hat Supersonden-Automatik",
  "cc.filter.no_attack_auto.planet": "hat keine Sonden-Automatik",
  "cc.filter.no_attack_auto.sun": "hat keine Supersonden-Automatik",
  "cc.filter.auto_targets_same_tier.planet": "Automatik zielt auf einen Planeten",
  "cc.filter.auto_targets_same_tier.sun": "Automatik zielt auf eine Sonne",
  "cc.filter.auto_targets_upper_tier.planet": "Automatik zielt auf eine Sonne",
  "cc.filter.auto_targets_upper_tier.sun": "Automatik zielt auf das Schwarze Loch",
  "cc.filter.auto_threshold_gt": "Automatikschwelle >",
  "cc.filter.auto_threshold_gt.operand0": "über",
  "cc.filter.auto_threshold_lt": "Automatikschwelle <",
  "cc.filter.auto_threshold_lt.operand0": "unter",
  "cc.filter.no_automation": "untätig (gar keine Automatik)",
  "cc.filter.near_friendly_sun": "im Radius einer befreundeten Sonne oder Basis",
  "cc.filter.not_near_friendly_sun": "ausserhalb des Radius einer befreundeten Sonne oder Basis",
  "cc.filter.under_attack": "unter Angriff",
  "cc.filter.planets_in_radius_gt": "eigene Planeten im Radius >",
  "cc.filter.planets_in_radius_gt.operand0": "mehr als",
  "cc.filter.owner_mine": "eigene",
  "cc.filter.owner_neutral": "neutral",
  "cc.filter.owner_hostile": "in fremder Hand",
  "cc.filter.collapse_ready": "bereit zum Kollaps",
  "cc.filter.sun_control_gte": "eigene Sonnenkontrolle ≥",
  "cc.filter.sun_control_gte.operand0": "mindestens",
  "cc.filter.sun_control_gte.unit0": "%",

  "cc.action.set_upgrade_auto": "Auto-Upgrade setzen",
  "cc.action.clear_upgrade_auto": "Auto-Upgrade entfernen",
  "cc.action.upgrade_once": "Eine Stufe aufwerten",
  "cc.action.upgrade_max": "So weit aufwerten wie bezahlbar",
  "cc.action.upgrade_base_once": "Eine Stufe aufwerten",
  "cc.action.upgrade_base_max": "So weit aufwerten wie bezahlbar",
  "cc.action.clear_attack_auto": "Sonden-Automatik entfernen",
  "cc.action.relay_nearest_sun": "Automatik zur nächsten befreundeten Sonne",
  "cc.action.relay_nearest_sun.operand": "Schwelle",
  "cc.action.relay_picked_target": "Automatik auf das gewählte Ziel",
  "cc.action.relay_picked_target.operand": "Schwelle",
  "cc.action.send_nearest_sun": "Sonden zur nächsten befreundeten Sonne schicken",
  "cc.action.send_nearest_sun.operand": "Anteil",
  "cc.action.send_nearest_sun.unit": "%",
  "cc.action.send_picked_target": "Sonden auf das gewählte Ziel schicken",
  "cc.action.send_picked_target.operand": "Anteil",
  "cc.action.send_picked_target.unit": "%",
  "cc.action.send_nearest_neutral_planet": "Sonden auf den nächsten neutralen Planeten schicken",
  "cc.action.send_nearest_neutral_planet.operand": "Anteil",
  "cc.action.send_nearest_neutral_planet.unit": "%",
  "cc.action.send_nearest_neutral_sun": "Sonden auf die nächste neutrale Sonne schicken",
  "cc.action.send_nearest_neutral_sun.operand": "Anteil",
  "cc.action.send_nearest_neutral_sun.unit": "%",
  "cc.action.send_nearest_player_planet": "Sonden auf den nächsten Planeten der gewählten Spielerin schicken",
  "cc.action.send_nearest_player_planet.operand": "Anteil",
  "cc.action.send_nearest_player_planet.unit": "%",
  "cc.action.relay_black_hole": "Automatik zum Schwarzen Loch der Galaxie",
  "cc.action.relay_black_hole.operand": "Schwelle",
  "cc.action.relay_picked_sun": "Automatik auf die gewählte Sonne",
  "cc.action.relay_picked_sun.operand": "Schwelle",
  "cc.action.clear_relay": "Supersonden-Automatik entfernen",
  "cc.action.send_black_hole": "Supersonden zum Schwarzen Loch der Galaxie schicken",
  "cc.action.send_black_hole.operand": "Anteil",
  "cc.action.send_black_hole.unit": "%",
  "cc.action.send_picked_sun": "Supersonden auf die gewählte Sonne schicken",
  "cc.action.send_picked_sun.operand": "Anteil",
  "cc.action.send_picked_sun.unit": "%",
  "cc.action.send_nearest_neutral_sun_from_sun":
    "Supersonden auf die nächste neutrale Sonne schicken",
  "cc.action.send_nearest_neutral_sun_from_sun.operand": "Anteil",
  "cc.action.send_nearest_neutral_sun_from_sun.unit": "%",
  "cc.action.select_on_map": "Auf der Karte auswählen",
  "cc.targetPlayer.label": "Zielspieler",
  "cc.targetPlayer.placeholder": "Spieler wählen",

  "cc.error.tooManyFilters": (f: Fmt, max: string) => `Höchstens ${f.n(+max)} Filter.`,
  "cc.error.unknownFilter": "Unbekannter Filter.",
  "cc.error.filterWrongSubject": "Ein Filter passt nicht zu dieser Auswahl.",
  "cc.error.filterMissingValue": "Einem Filter fehlt ein Wert.",
  "cc.error.filterNeedsNumber": (_f: Fmt, label: string) => `${label} braucht eine Zahl.`,
  "cc.error.operandRange": (f: Fmt, label: string, min: string, max: string) =>
    `${label} muss zwischen ${f.n(+min)} und ${f.n(+max)} liegen.`,
  "cc.error.duplicateFilter": "Dieser Filter steht schon in der Liste.",
  "cc.error.contradictoryFilters": "Diese beiden Filter widersprechen sich.",
  "cc.error.requiresFilter": (_f: Fmt, label: string) => `Zuerst "${label}" hinzufügen.`,
  "cc.error.emptyRange": "Kein Körper kann diesen Bereich treffen.",
  "cc.error.unknownAction": "Unbekannte Aktion.",
  "cc.error.actionWrongSubject": "Diese Aktion passt nicht zu dieser Auswahl.",
  "cc.error.pickSun": "Eine Sonne auf der Karte wählen.",
  "cc.error.pickPlayer": "Eine Spielerin oder einen Spieler wählen.",
  "cc.error.pickTarget": "Ein Ziel auf der Karte wählen.",

  "cc.section.filter": "Filter",
  "cc.section.action": "Aktion",
  "cc.selectOnMap": "Himmelskörper",
  "cc.viewCentre": "Bildmitte",
  "cc.readout.point": (f: Fmt, x: string, y: string) =>
    `zentriert auf ${f.n(+x)}, ${f.n(+y)}`,
  "cc.readout.galaxy": (f: Fmt, id: string) => `Galaxie #${f.n(+id)}`,
  "cc.galaxyInView": "Galaxie im Bild",
  "cc.checkingWithServer": "Wird beim Server nachgefragt …",
  "cc.pickOneBody": "Zuerst genau einen Planeten oder eine Sonne auf der Karte wählen.",
  "cc.verifyToRent": "E-Mail bestätigen, um die Kommandozentrale zu mieten.",
  "cc.chooseFilter": "Filter wählen",
  "cc.removeFilter": (_f: Fmt, label: string) => `${label} entfernen`,
  "cc.noFilters": (_f: Fmt, subject: string) => `Keine Filter: alle eigenen ${subject}.`,
  "cc.selectedOnMap": (f: Fmt, n: string, subject: string) =>
    `${f.n(+n)} ${subject} auf der Karte ausgewählt.`,
  "cc.running": (f: Fmt, action: string, n: string, subject: string) =>
    `"${action}" läuft auf ${f.n(+n)} ${subject}.`,
  "cc.confirmDetail": (f: Fmt, action: string, changed: string, matched: string, subject: string) =>
    `${action}: ${f.n(+changed)} von ${f.n(+matched)} passenden ${subject} ändern sich.`,

  // CPU: der Vorrat, den ein Befehl verbraucht, und warum Anwenden aus ist.
  "cc.cpu.label": "CPU",
  "cc.cpu.pool": (f: Fmt, cpu: number, max: number) => `${f.n(cpu)} / ${f.n(max)}`,
  "cc.cpu.rate": (f: Fmt, perMin: number) => `+${f.n(perMin)}/Min`,
  "cc.cpu.cost": (f: Fmt, each: number, n: number, noun: string, total: number) =>
    `${f.n(each)} CPU je · ${f.n(n)} ${noun} · ${f.n(total)} CPU`,
  "cc.cpu.short": (f: Fmt, needed: number, have: number) =>
    `Zu wenig CPU: ${f.n(needed)} nötig, ${f.n(have)} verfügbar.`,
  "cc.cpu.ready": (f: Fmt, minutes: number) =>
    `Bereit in ${f.n(minutes)} ${f.plural(minutes, "Minute", "Minuten")}.`,
  "cc.cpu.narrow": "Ein voller Vorrat reicht dafür nicht; Filter einschränken oder Teilausführung erlauben.",
  "cc.cpu.partial": (f: Fmt, fit: number, total: number, noun: string, needed: number, have: number) =>
    `Läuft auf ${f.n(fit)} von ${f.n(total)} ${noun}: ${f.n(needed)} CPU nötig, ${f.n(have)} verfügbar.`,
  "cc.allowPartial": "Teilausführung erlauben",
  "cc.rentToApply": "Kommandozentrale mieten, um einen Befehl anzuwenden.",
  "cc.boost.active": (f: Fmt, mult: number, ms: number) => `Regeneration x${f.n(mult)}, noch ${f.duration(ms)}`,
  "cc.boost.buy": (f: Fmt, mult: number, hours: number, credits: number) =>
    `Regeneration x${f.n(mult)} für ${f.n(hours)} h · ${f.n(credits)} Credits`,
  "cc.boost.extend": (f: Fmt, hours: number, credits: number) => `${f.n(hours)} h verlängern · ${f.n(credits)} Credits`,
  "cc.boost.buyDetail": (f: Fmt, mult: number, hours: number, credits: number) =>
    `${f.n(credits)} Credits für ${f.n(hours)} Stunden CPU-Regeneration mit x${f.n(mult)}. Die Grösse des Vorrats bleibt gleich.`,
  "cc.boost.extendDetail": (f: Fmt, hours: number, credits: number) =>
    `${f.n(credits)} Credits verlängern den laufenden Boost um ${f.n(hours)} Stunden.`,

  // Gespeicherte Abfragen.
  "cc.preset.section": "Vorlagen",
  "cc.preset.name": "Name der Vorlage",
  "cc.preset.save": "Speichern",
  "cc.preset.saved": (_f: Fmt, name: string) => `Als «${name}» gespeichert.`,
  "cc.preset.saveFailed": (_f: Fmt, name: string) => `«${name}» konnte nicht gespeichert werden.`,
  "cc.preset.delete": (_f: Fmt, name: string) => `${name} löschen`,
  "cc.preset.full": (f: Fmt, max: number) =>
    `${f.n(max)} Vorlagen gespeichert. Lösche eine, oder überschreibe einen vorhandenen Namen.`,
  "cc.preset.every": (f: Fmt, minutes: number) => `Alle ${f.n(minutes)} Min.`,
  "cc.preset.nextRun": (f: Fmt, ms: number) => `nächster Lauf in ${f.duration(ms)}`,
  "cc.preset.minutesUnit": "Min.",
  "cc.preset.schedule": "Planen",
  "cc.preset.scheduleFor": (_f: Fmt, name: string) => `${name} planen`,
  "cc.preset.scheduleMinutes": (_f: Fmt, name: string) => `Minuten zwischen den Läufen von ${name}`,
  "cc.preset.stop": "Stopp",
  "cc.preset.stopFor": (_f: Fmt, name: string) => `Zeitplan von ${name} beenden`,
  "cc.preset.scheduleFailed": (_f: Fmt, name: string) => `«${name}» konnte nicht geplant werden.`,
  "cc.preset.status.ran": (f: Fmt, changed: number, at: number) =>
    `Letzter Lauf ${f.ago(at)}: ${f.n(changed)} geändert.`,
  "cc.preset.status.partial": (f: Fmt, changed: number, at: number) =>
    `Letzter Lauf ${f.ago(at)}: ${f.n(changed)} geändert, angehalten, als die CPU ausging. Der nächste Lauf macht dort weiter.`,
  "cc.preset.partialMarker": "teilweise",
  "cc.preset.status.noCpu": (f: Fmt, at: number) => `Letzter Lauf ${f.ago(at)}: übersprungen, zu wenig CPU.`,
  "cc.preset.status.rentLapsed": (f: Fmt, at: number) =>
    `Letzter Lauf ${f.ago(at)}: übersprungen, das Abo ist abgelaufen. Nach der Verlängerung geht es weiter.`,
  "cc.preset.status.busy": (f: Fmt, at: number) =>
    `Letzter Lauf ${f.ago(at)}: übersprungen, der vorherige Lauf war noch nicht fertig.`,
  "cc.preset.status.invalid": (f: Fmt, at: number) =>
    `Zeitplan beendet ${f.ago(at)}: diese Abfrage kann nicht mehr ausgeführt werden.`,

  // Die Trefferliste und die Anzeige neben dem auf der Karte gewählten Ziel.
  "cc.matchesCount": (f: Fmt, total: number) => `Treffer (${f.n(total)})`,
  "cc.col.id": "ID",
  "cc.col.level": "Stufe",
  "cc.col.probes": "Besatzung",
  "cc.sortBy": (_f: Fmt, column: string) => `Nach ${column} sortieren`,
  "cc.noTarget": "kein Ziel",
  "cc.targetPlanet": (f: Fmt, id: number) => `Planet #${f.n(id)}`,
  "cc.targetSun": (f: Fmt, id: number) => `Sonne #${f.n(id)}`,

  // ── Panels: Rangliste, Spieler, Chat, Quests, Technik ──────────────────────────
  "panel.leaderboard": "Rangliste",
  "panel.player": "Spieler",
  "panel.tech": "Technologie-Upgrades",
  "ranks.tabPlayers": "Spieler",
  "ranks.tabClans": "Clans",
  "ranks.player": "Spieler",
  "ranks.clan": "Clan",
  "ranks.energy": "Energie",
  "ranks.members": "Mitglieder",
  "ranks.noPlayers": "Noch keine Spieler",
  "ranks.noClans": "Noch keine Clans",
  "player.guest": "Gast",

  "chat.empty": "Noch keine Nachrichten",
  "chat.placeholderClan": "Nachricht an deinen Clan …",
  "chat.placeholderGlobal": "Nachricht schreiben …",
  // ── Patch notes ─────────────────────────────────────────────────────────────
  "patchNotes.heading": "Patchnotes",
  "patchNotes.readAll": "Alle Patchnotes ansehen",

  "tips.heading": "Tipp",
  "tips.next": "Nächster Tipp",
  "tips.dontShow": "Nicht mehr zeigen",
  "tips.sendModifiers.title": "Senden ohne Ring",
  "tips.sendModifiers.body":
    "Halte beim Ziehen eine Ziffer, um den Ring zu überspringen: 1 bis 9 senden 10% bis 90% der Besatzung, 0 sendet alles. Halte C, um genau so viel zu senden, wie das Ziel kostet.",
  "tips.automation.title": "Dauerbefehle",
  "tips.automation.body":
    "Halte beim Ziehen die Leertaste, um eine Automatisierung zu setzen statt einmal zu starten. Die Quelle greift das Ziel dann selbst an, sobald sie über dem Schwellwert liegt.",
  "tips.boxSelect.title": "Mehrere Planeten auswählen",
  "tips.boxSelect.body":
    "B schaltet die Rahmenauswahl um; ein in diesem Modus gezogener Rahmen ersetzt deine Auswahl, sofern du nicht Shift hältst. Ctrl oder Cmd und Ziehen zieht einen Rahmen, ohne den Modus einzuschalten, und erweitert immer.",
  "tips.pan.title": "Die Kamera bewegen",
  "tips.pan.body":
    "WASD oder die Pfeiltasten verschieben die Ansicht. Scrollen zoomt, ebenso + und -. Während eines Startziehens verschiebt auch der Bildschirmrand die Ansicht.",
  "tips.touch.title": "Touch-Steuerung",
  "tips.touch.body": "Tippe auf einen Himmelskörper für sein Menü, und halte den Finger darauf für sein Menü oder die Karte des Besitzers, auch wenn etwas ausgewählt ist. Ziehe von deinem Planeten oder deiner Sonne auf ein Ziel und drücke dann Senden am Rad; vom Ring wegziehen nimmt eine Einstellung zurück. Mit einer Auswahl fügt Tippen auf eigene Körper sie hinzu oder entfernt sie. Rahmen und Rahmen+ ziehen eine Auswahl auf; mit zwei Fingern zoomst du.",
  "tips.install.title": "Als App installieren",
  "tips.install.body":
    "Lege SWARM auf deinen Startbildschirm. Es öffnet im Vollbild, ohne Browserleisten.",
  "tips.invite.title": "Freunde einladen, Credits verdienen",
  "tips.invite.body": (f: Fmt, reward: number, energy: number) =>
    `Im Anpassen-Panel liegt dein Einladungslink. Du bekommst ${f.n(reward)} Credits, sobald jemand, der ihm folgt, ${f.n(energy)} Gesamtenergie erreicht, und die Zahl bezahlter Einladungen ist nicht begrenzt.`,
  "tips.borderToll.title": "Grenzübergänge wählen",
  "tips.borderToll.body": (f: Fmt, graceDays: number, decayPerDay: number, openDays: number) =>
    `Eine Galaxie, die neue Spieler schützt, ist in den ersten ${f.n(graceDays)} Tagen unerreichbar. Danach sinkt der Zoll um ${f.n(decayPerDay)}% pro Tag und erreicht bis Tag ${f.n(openDays)} 0%. Eine Galaxie hat immer gar keine Grenze.`,
  "tips.instability.title": "Galaxien halten nicht ewig",
  "tips.instability.body": (f: Fmt, instabilityDays: number, startRate: number) =>
    `Das Schwarze Loch einer Galaxie wird mit ${f.n(instabilityDays)} Tagen instabil und beginnt, seine eigene Garnison aufzuzehren, ${f.n(startRate)} Megasonde am ersten Tag und danach jeden Tag doppelt so viel. Erreicht sie 0, kollabiert die Galaxie und zahlt niemandem etwas aus.`,
  "tips.collapse.title": "Eine Galaxie kollabieren",
  "tips.collapse.body": (f: Fmt, megaprobes: number) =>
    `Ein Kollaps braucht ${f.n(megaprobes)} Megasonden am Schwarzen Loch und jede Sonne der Galaxie in deiner Hand oder in der eines Clan-Verbündeten. Er gibt jeder Sonne, die du irgendwo besitzt, dauerhaft 1 Energie pro Minute mehr, und jedes Clanmitglied mit einer Sonne in der Galaxie bekommt das ebenfalls.`,

  "quest.heading": "Quests",
  "quest.show": "Quests einblenden",
  "quest.hide": "Quests ausblenden",
  "quest.conquerPlanet.title": "Einen Planeten erobern",
  "quest.conquerPlanet.body": "Ziehe von deinem Planeten auf den markierten Planeten und lass los. Ein Ring erscheint: zieh am Griff, um die Anzahl Sonden zu wählen, dann drück Senden oder Enter. (Abkürzung: 0 halten, während du ziehst, schickt alles.)",
  "quest.conquerPlanet.bodyTouch":
    "Ziehe von deinem Planeten auf einen Zielplaneten und heb den Finger. Ein Ring erscheint: dreh ihn, um die Anzahl Sonden zu wählen, dann tippe auf Senden. Oder tippe auf deinen Planeten, wähle Senden und tippe auf das Ziel.",
  "quest.expand.title": "Ausbreiten",
  "quest.expand.body": (f: Fmt, count: number) =>
    `Erobere weitere neutrale Planeten, bis dir ${f.n(count)} gehören. Die Zahl auf einem Planeten ist seine Besatzung, und jeder grössere Schwarm erobert ihn.`,
  "quest.gather.title": "Sonden sammeln",
  "quest.gather.body":
    "Zieh von einem deiner Planeten auf einen anderen deiner Planeten, und die Sonden verstärken seine Besatzung. Jeder deiner Planeten produziert Sonden, also ist Sammeln auf einem Planeten der schnelle Weg zur ersten Aufwertung.",
  "quest.gather.bodyTouch":
    "Zieh von einem deiner Planeten auf einen anderen und tippe auf Senden, oder tippe auf einen Planeten, wähle Senden und tippe auf den anderen. Die Sonden verstärken seine Besatzung, der schnelle Weg zur ersten Aufwertung.",
  "quest.upgradePlanet.title": "Einen Planeten aufwerten",
  "quest.upgradePlanet.body": (f: Fmt, cost: number) =>
    `Sammle ${f.n(cost)} Sonden auf einem Planeten, klick oder tippe ihn an und wähle Aufwerten in seinem Menü. Ein Planet, der sich eine Aufwertung leisten kann, pulsiert. Höhere Stufen produzieren schneller.`,
  "quest.conquerSun.title": "Eine Sonne erobern",
  "quest.conquerSun.body": (f: Fmt, cost: number) =>
    `Zieh von einem deiner Planeten auf eine Sonne. Bei der Ankunft werden je ${f.n(cost)} Sonden zu 1 Supersonde, der Rest geht verloren. Die Zahl auf einer Sonne ist die Anzahl ihrer Supersonden-Verteidiger, und du brauchst mehr als das.`,
  "quest.skip": "Tutorial überspringen",
  "quest.skipTitle": "Tutorial überspringen?",
  "quest.skipDetail": (_f: Fmt, amount: string) =>
    `Alle Quests werden als erledigt markiert, und ihre restlichen Belohnungen, ${amount}, werden nicht ausbezahlt. Clan, Technik, Befehle und Anpassen erscheinen sofort.`,
  "quest.skipConfirm": "Tutorial überspringen",
  "quest.toast.complete": (_f: Fmt, title: string) => `Quest erledigt: ${title}`,
  "quest.toast.unlocked": (_f: Fmt, names: string) => `Freigeschaltet: ${names}.`,

  "tech.velocity": "Geschwindigkeit",
  "tech.construction": "Konstruktion",
  "tech.defense": "Verteidigung",
  "tech.toughness": "Zähigkeit",
  "tech.conversion": "Umwandlung",
  "tech.assault": "Angriff",
  "tech.salvage": "Bergung",
  "tech.navigation": "Navigation",
  "tech.terraforming": "Terraforming",
  "tech.velocity.desc": (_f: Fmt, x: string) => `${x}× Schwarmgeschwindigkeit`,
  "tech.construction.desc": (_f: Fmt, x: string) => `${x}× Produktionsrate`,
  "tech.defense.desc": (_f: Fmt, x: string) => `${x}× Verteidigung nahe Sonnen oder Basen`,
  "tech.toughness.desc": (_f: Fmt, pct: string) => `${pct}% der Verluste zurückgewinnen`,
  "tech.conversion.desc": (_f: Fmt, pct: string) => `Supersonden ${pct}% günstiger`,
  "tech.assault.desc": (_f: Fmt, x: string) => `${x}× Angriff nahe Sonnen oder Basen`,
  "tech.salvage.desc": (_f: Fmt, pct: string) => `${pct}% der Angriffsverluste zurück`,
  "tech.navigation.desc": (_f: Fmt, pct: string) => `${pct}% weniger Verlust zwischen Galaxien`,
  "tech.terraforming.desc": (_f: Fmt, pct: string) => `Planetenstufen ${pct}% günstiger`,
  "tech.branch.economy": "Wirtschaft",
  "tech.branch.offense": "Angriff",
  "tech.branch.defense": "Verteidigung",
  "tech.branch.logistics": "Logistik",
  "tech.requires": (_f: Fmt, name: string, level: number) => `Braucht ${name} Stufe ${level}`,
  "tech.resetAll": "Alle Upgrades zurücksetzen",

  "common.confirm": "Bestätigen",
  "common.ok": "OK",
  "common.saving": "Speichert…",
  "install.label": "Install",
  "install.title": "App installieren",
  "install.cta": "SWARM installieren",

  // ── Installationshinweis (mobil, Popup beim Laden) ──────────────────────────────
  "installPrompt.title": "SWARM installieren",
  "installPrompt.body":
    "Füge SWARM deinem Startbildschirm hinzu. Es öffnet sich im Vollbild, ohne Adressleiste des Browsers.",
  "installPrompt.install": "Installieren",

  // ── Clan-Panel ─────────────────────────────────────────────────────────────────
  "panel.clan": "Clan",
  "clan.notInAClan": "Du bist in keinem Clan.",
  "clan.energyNote":
    "Energie, Technik und Prestige werden nie geteilt und bleiben auf deinem eigenen Konto. Sobald du beitrittst, wirken deine Upgrades auch im Radius der Sonne oder Basis eines Clan-Verbündeten.",
  "clan.verifyToJoin": "Bestätige deine E-Mail-Adresse, um einen Clan zu gründen oder ihm beizutreten.",
  "clan.namePlaceholder": "Clanname",
  "clan.usernamePlaceholder": "Benutzername",
  "clan.unknownClan": "Unbekannter Clan",
  "clan.unknownPlayer": "Unbekannt",
  "clan.roleOwner": "Eigentümer",
  "clan.roleLeader": "Anführer",
  "clan.promote": "Befördern",
  "clan.demote": "Zurückstufen",
  "clan.promoteToLeader": "Zum Anführer befördern",
  "clan.demoteToMember": "Zum Mitglied zurückstufen",
  "clan.error.emptyName": "Name darf nicht leer sein",
  "clan.error.playerNotFound": "Spieler nicht gefunden",
  "clan.error.playerNotVerified": "Dieser Spieler hat seine E-Mail-Adresse nicht bestätigt",

  // ── Konto ──────────────────────────────────────────────────────────────────────
  "panel.account": "Konto",
  "user.guest": "Gast",
  "user.usernamePlaceholder": "Benutzername",
  "user.editUsername": "Benutzernamen ändern",
  "user.verified": "Bestätigt",
  "user.linkEmail": "E-Mail verknüpfen",
  "user.changeEmail": "E-Mail ändern",
  "user.error.usernameLength": (f: Fmt, max: number) => `Benutzername muss 1-${f.n(max)} Zeichen haben`,
  "user.error.usernameTaken": "Dieser Benutzername ist bereits vergeben",
  "user.error.usernameFailed": "Benutzername konnte nicht gespeichert werden. Versuch es noch einmal.",

  // ── E-Mail-Bestätigung ─────────────────────────────────────────────────────────
  "verify.sending": "Wird gesendet …",
  "verify.sendCode": "Code senden",
  "verify.codeSentTo": (_f: Fmt, email: string) =>
    `Code an ${email} gesendet. Gib den 6-stelligen Code ein.`,
  "verify.codePlaceholder": "000000",
  "verify.verifying": "Wird geprüft …",
  "verify.verify": "Bestätigen",
  "verify.error.sendFailed": "E-Mail konnte nicht gesendet werden",
  "verify.error.failed": "Bestätigung fehlgeschlagen",
  "verify.error.badEmail": "Gültige E-Mail-Adresse eingeben",
  "verify.error.badCode": "Den 6-stelligen Code eingeben",
  "api.verify.invalidEmail": "Ungültige E-Mail-Adresse",
  "api.verify.authRequired": "Anmeldetoken erforderlich",
  "api.verify.sendFailed": "Bestätigungs-E-Mail konnte nicht gesendet werden",
  "api.verify.invalidCode": "Ungültiger Code",
  "api.verify.noPending": "Keine offene Bestätigung. Fordere einen neuen Code an.",
  "api.verify.expired": "Code abgelaufen. Fordere einen neuen Code an.",
  "api.verify.tooManyAttempts": "Zu viele Versuche. Fordere einen neuen Code an.",
  "api.verify.unavailable": "Dienst nicht verfügbar. Versuch es später noch einmal.",
  "api.verify.failed": "Bestätigung fehlgeschlagen",
  "api.verify.emailTaken": "Diese E-Mail-Adresse gehört bereits zu einem anderen Konto.",

  // ── Transaktions-E-Mail ────────────────────────────────────────────────────────
  "email.newGalaxy.subject": "SWARM - Eine neue Galaxie ist entstanden!",
  "email.newGalaxy.lead": "Eine <strong>neue Galaxie</strong> ist gerade entstanden.",
  "email.newGalaxy.body": "Sichere dir ein Stück davon, bevor sie sich füllt.",
  "email.newGalaxy.cta": "Zurück ins Spiel und Gebiet beanspruchen!",
  "email.unsubscribe": "Benachrichtigungen abbestellen",
  "email.verify.subject": "Dein SWARM-Bestätigungscode",
  "email.verify.lead": "Gib diesen Code ein, um deine E-Mail zu bestätigen:",
  "email.verify.expires": (f: Fmt, minutes: number) => `Dieser Code läuft in ${minutes} ${f.plural(minutes, "Minute", "Minuten")} ab.`,

  // ── Skins und Laden ────────────────────────────────────────────────────────────
  "panel.cosmetics": "Anpassen",
  "skins.commandCenter": "Kommandozentrale",
  "skins.rent": "Mieten",
  "skins.renew": "Verlängern",
  "skins.colour": "Farbe",
  "skins.colourHue": "Farbton",
  "skins.applyColour": "Farbe übernehmen",
  "skins.skins": "Skins",
  "skins.particleEffects": "Partikeleffekte",
  "skins.emotes": "Emotes",
  "skins.emoteFree": "Gratis",
  "skins.emoteOwned": "Im Besitz",
  "skins.emotesNote": (f: Fmt, minutes: number) => `Im Rad eines eigenen Himmelskörpers Emote wählen. Alle sehen es ${f.n(minutes)} Minuten lang.`,
  "skins.equip": "Anlegen",
  "skins.equipped": "Angelegt",
  "skins.copy": "Kopieren",
  "skins.copied": "Kopiert",
  "skins.noInvites": "Noch keine Einladungen.",
  "skins.generatingLink": "Dein Link wird erstellt …",

  // ── Radialmenüs ────────────────────────────────────────────────────────────────
  // Kurz aus Platzgründen: diese sitzen auf einem kleinen Bogen um den Körper.
  "radial.close": "Schliessen",
  "radial.cancel": "Abbrechen",
  "radial.upgrade": "Aufwerten",
  "radial.build": "Bauen",
  "radial.mark": "Markieren",
  "radial.owner": "Eigentümer",
  "radial.abandon": "Aufgeben",
  "radial.auto": "Auto",
  "radial.select": "Wählen",
  "radial.selected": "Gewählt",
  "radial.collapse": "Kollabieren",
  "radial.unstableIn": (_f: Fmt, duration: string) => `instabil, noch ${duration}`,
  "radial.unstableBite": (f: Fmt, count: number, duration: string) =>
    `frisst ${f.n(count)} ${f.plural(count, "Megasonde", "Megasonden")} in ${duration}`,
  "radial.unstableHold": (f: Fmt, perDay: number) => `${f.n(perDay)} pro Tag zum Halten`,
  "radial.blackHole": "Schwarzes Loch",
  "radial.intergalactic": "INTERGALAKTISCH",
  "radial.someIntergalactic": "TEILS INTERGALAKTISCH",
  "radial.unreachable": "UNERREICHBAR",
  "radial.lostInTransit": (f: Fmt, pct: number) => `${f.n(pct)}% gehen unterwegs verloren`,
  "radial.unreachableDetail": "diese Galaxie ist noch in ihrer Schutzfrist",
  "rim.give": "Geben",
  "rim.rename": "Name",
  "rim.emote": "Emote",
  "rim.emoteShield": "Schild",
  "rim.emoteSwords": "Schwerter",
  "rim.emoteAngry": "Wütend",
  "rim.emoteLaughing": "Lachen",
  "rim.emoteQuestion": "Frage",
  "rim.emoteExclamation": "Achtung",
  "rim.emoteSkull": "Schädel",
  "rim.emoteBrain": "Gehirn",
  "rim.emoteBomb": "Bombe",
  "radial.takesIt": "nimmt es ein",
  "radial.levelsUp": "stuft es auf",
  "radial.needAtLeast": (f: Fmt, n: number) => `braucht ≥${f.n(n)}`,
  "radial.nothingArrives": "kommt nichts an",
  "radial.set": "Setzen",
  "radial.upgradeCost": (f: Fmt, held: number, cost: number) => `${f.n(held)} / ${f.n(cost)} Sonden`,
  "radial.collapseCost": (f: Fmt, megaprobes: number, threshold: number) =>
    `${f.n(megaprobes)} / ${f.n(threshold)} Megasonden`,
  "radial.countingSuns": "Sonnen dieser Galaxie werden noch gezählt",
  "radial.collapseNeedsOwner": "nur der Eigentümer kann kollabieren",
  "radial.sunControl": (f: Fmt, friendly: number, required: number) =>
    `${f.n(friendly)} / ${f.n(required)} Sonnen`,

  // ── Startbildschirm ────────────────────────────────────────────────────────────
  "landing.play": "SPIELEN",
  "landing.retry": "ERNEUT",
  "landing.statusConnecting": "Verbindung zum Server …",
  "landing.statusAccount": "Konto wird geprüft …",
  "landing.statusGalaxy": "Galaxie wird geladen …",
  "landing.statusEntering": "Eintritt in die Galaxie …",

  // ── Karte: Modi und Zuganzeige ─────────────────────────────────────────────────

  "drag.auto": "AUTO",
  "drag.firesAt": (f: Fmt, threshold: number, unit: string) =>
    `feuert bei ${f.n(threshold)} ${unit}`,
  "drag.releaseOnTarget": "auf einem Ziel loslassen",
  "drag.percentOfUnits": (f: Fmt, pct: number, count: number, unit: string) =>
    `${f.n(pct)}% · ${f.n(count)} ${unit}`,
  "drag.unitsAvailable": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} verfügbar`,
  "drag.arrivesAs": (f: Fmt, count: number, unit: string) =>
    `kommt als ${f.n(count)} ${unit} an`,
  "drag.upTo": (f: Fmt, count: number, unit: string) => `bis zu ${f.n(count)} ${unit}`,
  "drag.takesWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · nimmt es ein`,
  /** Held C on a friendly planet: the exact payload that buys it its next level. */
  "drag.levelsUpWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · stuft es auf`,
  /** Held G on a planet of yours under attack: the payload that holds it. */
  "drag.holdsWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · hält es`,
  "drag.intergalactic": (f: Fmt, pct: number) =>
    `INTERGALAKTISCH - ${f.n(pct)}% gehen unterwegs verloren`,
  "drag.unreachable": "UNERREICHBAR - diese Galaxie ist noch in ihrer Schutzfrist",
  "drag.legend": "0-9 halten schickt diesen %-Anteil, C nimmt es ein oder stuft es auf, G hält es, LEERTASTE automatisiert",
  "drag.legendTouch": "loslassen, um die Menge zu wählen; das Rad markiert die Menge, die einnimmt oder aufstuft, und hat Auto",
  "drag.sourcesInRange": (f: Fmt, eligible: number, total: number, noun: string, time: string) =>
    `${f.n(eligible)} von ${f.n(total)} ${noun}${time ? ` · ${time}` : ""}`,

  // ── Karte: Meldungen ───────────────────────────────────────────────────────────
  "toast.autoRelayAt": (f: Fmt, threshold: number) =>
    `Auto-Weiterleitung bei ${f.n(threshold)} Supersonden gesetzt.`,
  "toast.autoAttackAt": (f: Fmt, threshold: number) =>
    `Auto-Angriff bei ${f.n(threshold)} Sonden gesetzt.`,
  "toast.autoAttackCleared": (f: Fmt, count: number, noun: string) =>
    `Auto-Angriff auf ${f.n(count)} ${noun} entfernt.`,
  "toast.autoAttackSetAt": (f: Fmt, count: number, noun: string, threshold: number, unit: string) =>
    `Auto-Angriff auf ${f.n(count)} ${noun} bei ${f.n(threshold)} ${unit} gesetzt.`,
  "toast.rateLimited": (f: Fmt, seconds: number) =>
    `Zu viele Aktionen auf einmal. Aktionen wieder möglich in ${f.n(seconds)}s.`,
  "toast.smallSwarmsHeld": (f: Fmt, count: number, perSecond: number) =>
    `${f.n(count)} kleine Schwärme zurückgehalten: Das Kleinschwarm-Kontingent ist aufgebraucht. Es füllt sich um ${f.n(perSecond)} pro Sekunde auf.`,
  "toast.autoUpgradeSet": (f: Fmt, count: number, noun: string) =>
    `Auto-Upgrade auf ${f.n(count)} ${noun} gesetzt.`,
  "toast.autoUpgradeCleared": (f: Fmt, count: number, noun: string) =>
    `Auto-Upgrade auf ${f.n(count)} ${noun} entfernt.`,
  "toast.gave": (f: Fmt, count: number, noun: string, name: string) =>
    `${f.n(count)} ${noun} an ${name} gegeben.`,

  // ── Körper an ein Clanmitglied geben ───────────────────────────────────────────
  "give.pickTitle": "Geben an",
  "give.noClanmates": "Du bist das einzige Mitglied deines Clans.",
  "give.confirmTitle": "An ein Clanmitglied geben",
  "give.confirmDetail": (f: Fmt, count: number, noun: string, name: string) =>
    `${f.n(count)} ${noun} an ${name} übergeben. Sonden und Stufen bleiben erhalten. Jede Automatisierung darauf wird gelöscht, und nur ${name} kann sie zurückgeben.`,
  "give.confirm": "Geben",
  "rename.title": "Namen vergeben",
  "rename.placeholder": "Name",
  "rename.hint": (f: Fmt, max: number) =>
    `Bis zu ${f.n(max)} Zeichen. Jeder Name kommt nur einmal vor. Leer lassen, um den Namen zu entfernen.`,
  "rename.error.length": (f: Fmt, max: number) => `Ein Name hat höchstens ${f.n(max)} Zeichen`,
  "rename.error.taken": "Dieser Name ist schon vergeben",
  "rename.error.verify": "Bestätige deine E-Mail, um Himmelskörper zu benennen",
  "rename.error.failed": "Der Name konnte nicht gespeichert werden. Versuche es noch einmal.",

  "flash.belowMegaprobeFloor": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% liegt unter den ${f.n(floor)} Supersonden, die eine Megasonde von hier aus kostet.`,
  "flash.belowSuperProbeFloor": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% liegt unter den ${f.n(floor)} Sonden, die eine Supersonde von hier aus kostet.`,
  "flash.belowBorderSuperProbes": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% liegt unter den ${f.n(floor)} Supersonden, die die Grenze überstehen.`,
  "flash.belowBorderProbes": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% liegt unter den ${f.n(floor)} Sonden, die die Grenze überstehen.`,
  "flash.unreachableGalaxy":
    "Diese Galaxie ist noch in ihrer Schutzfrist. Ihre Grenze vernichtet alles, was du schickst.",
  "flash.cannotTake": (f: Fmt, count: number, unit: string) =>
    `braucht ${f.n(count)} ${unit} zum Einnehmen`,
  /** Held C on a friendly planet this source cannot fund a level for. Doubles as the
   *  drag readout line, so the release refuses with the wording the preview showed. */
  "flash.cannotLevelUp": (f: Fmt, count: number, unit: string) =>
    `braucht ${f.n(count)} ${unit} für die nächste Stufe`,
  /** Held G on a planet of yours this source cannot send enough to hold. */
  "flash.cannotDefend": (f: Fmt, count: number, unit: string) =>
    `braucht ${f.n(count)} ${unit} zum Halten`,
  /** Held G where no send is needed, none can land in time, or Auto-upgrade would spend it. */
  "flash.defendNothing": "kein feindlicher Schwarm im Anflug",
  "flash.defendHolds": "hält ohne Hilfe",
  "flash.defendTooLate": "fällt, bevor dieser Schwarm ankommt",
  "flash.defendAutomated": "Auto-Aufwertung verbraucht, was ankommt; zum Verteidigen ausschalten",
  "flash.defendRelay": "das Relais dieses Planeten schickt weiter, was ankommt; zum Verteidigen ausschalten",
  /** A defend send that only holds if the launch is stamped in time. */
  "flash.defendClose": "knapp: ein um ein, zwei Sekunden verzögerter Start kann nach dem Angriff ankommen",
  "flash.sunSwarmsTargets": "Sonnenschwärme erreichen nur Sonnen und Schwarze Löcher.",
  "flash.planetsCannotReachBlackHole":
    "Planeten erreichen kein Schwarzes Loch. Schick von einer Sonne aus.",

  // ── Karte: Auswahlleiste ───────────────────────────────────────────────────────
  "rim.noAuto": "AutoAus",
  "rim.clear": "Leeren",
  "select.clearSelection": "Auswahl aufheben",
  "select.upgrade": "Gewählte Planeten aufwerten (nur die, die es sich leisten können)",
  "select.enableAutoUpgrade": "Auto-Upgrade für gewählte Planeten einschalten",
  "select.disableAutoUpgrade": "Auto-Upgrade für gewählte Planeten ausschalten",
  "select.removeAutoAttacks": "Auto-Angriffe aus der Auswahl entfernen",
  "select.give": "Gewählte Körper einem Clanmitglied geben",

  // ── Zweiter Durchgang ──────────────────────────────────────────────────────────
  // Clan-Panel.
  "clan.create": "Clan gründen",
  "clan.disband": "Clan auflösen",
  "clan.leave": "Clan verlassen",
  "clan.kick": "Entfernen",
  "clan.invite": "Einladen",
  "clan.join": "Beitreten",
  "clan.decline": "Ablehnen",
  "clan.pendingInvites": "Offene Einladungen",
  "clan.invitePlayer": "Spieler einladen",
  "clan.badgeOwner": "EIGENTÜMER",
  "clan.badgeLeader": "ANFÜHRER",
  "clan.members": "Mitglieder",
  "clan.chat": "Clan-Chat",

  // Spielerkarte.
  "player.focusOnMap": "Auf der Karte zeigen",
  "player.clanMember": "Clanmitglied",
  "player.kickFromClan": "Aus dem Clan entfernen",
  "player.inviteToClan": "In den Clan einladen",
  "player.cancelInvite": "Einladung zurückziehen",
  "player.planetsCount": (f: Fmt, n: number) => `Planeten: ${f.n(n)}`,
  "player.galaxiesCollapsed": (f: Fmt, n: number) => `Kollabierte Galaxien: ${f.n(n)}`,
  "player.energyPerSunPerMin": (f: Fmt, rate: number) => `${f.n(rate)} Energie/Sonne/Min`,
  "player.invitedYouToJoin": (_f: Fmt, clanName: string | null) =>
    `Hat dich eingeladen, ${clanName ?? "seinem Clan"} beizutreten`,

  // Kontopanel.
  "user.guestWarning":
    "Gastkonten sind nicht dauerhaft. Nach einer Weile kann der Zugang verloren gehen. Verknüpfe eine E-Mail, um dein Konto zu behalten.",
  "user.mailOnNewGalaxy": "E-Mail erhalten, wenn eine neue Galaxie entsteht",
  "user.showTips": "Beim Laden des Spiels einen Tipp zeigen",
  "user.colourVision": "Farbsehen",
  "user.relationColours": "Karte nach Beziehung färben",
  "rim.incoming": "Angriffe",
  "rim.idle": "Untätig",
  "map.incomingHelp": (_f: Fmt, eta: string) => `Nächsten angegriffenen Körper zeigen. Der erste Angriff trifft in ${eta} ein`,
  "map.idleHelp": "Nächsten untätigen Planeten zeigen",
  "user.colourVision.default": "Standard",
  "user.colourVision.protanDeutan": "Protanopie / Deuteranopie (Rot-Grün)",
  "user.colourVision.tritan": "Tritanopie (Blau-Gelb)",
  "user.colourVision.highContrast": "Hoher Kontrast",
  "user.logOut": "Abmelden",
  "user.logOutGuestWarning":
    "Beim Abmelden gibst du dieses Gastkonto auf. Ohne E-Mail-Adresse gibt es keinen Weg zurück, und um auf diesem Gerät wieder zu spielen, brauchst du ein Konto.",
  "user.restart": "Neustart",
  "user.confirmRestart": "Neustart bestätigen",
  "user.restartWarning": "Damit scheidest du aus und beginnst auf einem frischen Planeten neu.",
  "user.restarting": "Neustart…",
  "user.restartFailed": "Neustart fehlgeschlagen. Versuch es noch einmal.",
  "outOfPlanets.title": "Keine Planeten mehr",
  "outOfPlanets.detail":
    "Du hast keine Planeten, Sonnen, Schwarzen Löcher, Basen oder Meteoriten mehr. Neustart setzt dich auf ein neues Heimatsystem und behält Benutzername, Farbe, Credits, Technologie und Prestige.",

  // Startbildschirm.
  "landing.tagline": "Kostenloses Weltraumstrategie-MMO — erobere die Galaxie im Browser",
  "landing.connectFailed": "Verbindung fehlgeschlagen. Der Server ist vielleicht nicht erreichbar.",
  "landing.generatingWorld": "Deine Welt wird erzeugt …",
  "attest.checking": "Dein Browser wird geprüft …",
  "attest.challenge": "Bestätige, dass du ein Mensch bist, um weiterzuspielen.",
  "attest.required": "Dafür braucht es eine kurze Browser-Prüfung. Versuch es nochmals.",
  "attest.blocked": "Die Browser-Prüfung kommt nicht durch, darum werden deine Aktionen abgelehnt. Falls du einen Skript-Blocker verwendest, erlaube challenges.cloudflare.com und lade die Seite neu.",
  "api.attest.unavailable": "Browser-Prüfung nicht verfügbar. Versuch es später nochmals.",
  "api.attest.rejected": "Browser-Prüfung abgelehnt.",
  "landing.login": "Anmelden",
  "landing.skipAsGuest": "Stattdessen als Gast spielen",
  "landing.guestFailed": "Gastsitzung konnte nicht gestartet werden.",
  "landing.spawnTimedOut": "Der Server hat nicht geantwortet. Versuch es noch einmal.",
  "landing.guestNeedsAccount": "Dieser Browser blockiert die Geräteprüfung, die das Spielen als Gast benötigt. Erstelle ein Konto mit deiner E-Mail-Adresse, um zu spielen.",
  "landing.guestDeviceTaken": "Auf diesem Gerät gibt es schon ein Gastkonto. Erstelle ein Konto mit deiner E-Mail-Adresse, um zu spielen.",
  "landing.guestNetworkLimit": "Über dieses Netzwerk wurden heute zu viele Gastkonten erstellt. Erstelle ein Konto mit deiner E-Mail-Adresse, um zu spielen.",
  "landing.worldGenerating": "Die Welt wird noch erzeugt. Versuch es gleich noch einmal.",
  "landing.navHome": "Start",
  "landing.navHowToPlay": "Spielanleitung",
  "landing.navStrategy": "Strategie",
  "landing.navLeaderboard": "Rangliste",

  // Bestätigungsformular.
  "verify.enterEmail": "Gib deine E-Mail-Adresse ein, um dich anzumelden",
  "verify.title": "Anmelden oder registrieren",
  "verify.recoverHint": "Mit derselben E-Mail kommst du auf jedem Gerät zurück in dein Konto.",
  "verify.reEnterEmail": "Andere E-Mail verwenden",
  "verify.emailPlaceholder": "email@beispiel.ch",
  "verify.newEmailPlaceholder": "neue-email@beispiel.ch",

  // Chat.
  "chat.send": "Senden",
  "chat.translateToggle": "Nachrichten übersetzen",
  "chat.translatedFrom": (_f: Fmt, language: string) => `Übersetzt aus: ${language}`,
  "chat.showOriginal": "Original zeigen",
  "chat.showTranslation": "Übersetzung zeigen",
  "chat.translateNeedsDownload": (_f: Fmt, languages: string) => `Für Übersetzungen aus ${languages} lädt dein Browser einmalig ein Sprachmodell herunter.`,
  "chat.translateNeedsDetector": "Für Übersetzungen lädt dein Browser einmalig ein Sprachmodell herunter.",
  "chat.translateDownload": "Herunterladen",
  "chat.translateDownloading": (_f: Fmt, percent: number) => `Sprachmodell wird geladen: ${percent} %`,

  // Skins und Laden.
  "skins.verifyToSpend":
    "Bestätige deine E-Mail, um Credits auszugeben und weitere zu kaufen. Credits aus Meteoriten und Quests bleiben dir erhalten.",
  "skins.inviteFriends": "Freunde einladen",
  "skins.referralLine": (f: Fmt, reward: number, energy: number) =>
    `${f.n(reward)} Credits, wenn jemand über deinen Link ${f.n(energy)} Energie insgesamt erreicht.`,
  "skins.referralCampaignLine": (f: Fmt, reward: number, energy: number, left: string) =>
    `${f.n(reward)} Credits, doppelt so viel wie sonst, wenn jemand, der in den nächsten ${left} über deinen Link kommt, ${f.n(energy)} Energie insgesamt erreicht.`,
  "skins.buyFor": (f: Fmt, price: number) => `Kaufen · ${f.n(price)}`,
  "skins.buyNamed": (_f: Fmt, name: string) => `${name} kaufen`,
  "skins.spendDetail": (f: Fmt, price: number, before: number, after: number) =>
    `${f.n(price)} Credits ausgeben — Guthaben ${f.n(before)} → ${f.n(after)}.`,
  "skins.creditsBalance": (f: Fmt, credits: number) => `Credits: ${f.n(credits)}`,
  "skins.packBonus": (f: Fmt, n: number) => `+${f.n(n)} Bonus`,
  "skins.bonusEndsIn": (_f: Fmt, name: string, left: string) => `${name} endet in ${left}`,
  "skins.bestValue": "Bester Wert",
  "sale.body": "Jedes Paket gibt zusätzliche Credits, bis der Timer abläuft.",
  "sale.name.irregular": "Bonus-Credits",
  "sale.name.christmas": "Weihnachtsbonus",
  "sale.name.black-friday-2026": "Black-Friday-Bonus",
  "skins.inviteStats": (f: Fmt, invited: number, rewarded: number, earned: number) =>
    `Eingeladen: ${f.n(invited)} · Belohnt: ${f.n(rewarded)} · Verdient: ${f.n(earned)} Credits`,
  "skins.applyColourFor": (f: Fmt, price: number) => `Farbe übernehmen · ${f.n(price)} Credits`,

  // Technik-Panel.
  "tech.max": "MAX",
  "tech.energyBlurb":
    "Energie kommt aus Sonnen. Upgrades wirken nur im Radius einer Sonne oder Basis, die dir oder einem Clan-Verbündeten gehört.",
  "tech.energyLine": (f: Fmt, energy: number) => `Energie: ${f.n(energy)}`,
  "tech.collapseBonus": (f: Fmt, count: number, rate: number) =>
    `${f.n(count)} ${f.plural(count, "Kollaps", "Kollapse")}, jede Sonne bringt jetzt ${f.n(rate)} statt 1`,
  "tech.level": (f: Fmt, level: number) => `Stufe ${f.n(level)}`,
  "tech.energyProgress": (f: Fmt, have: number, cost: number) => `${f.n(have)} / ${f.n(cost)} Energie`,
  "tech.costEnergy": (f: Fmt, cost: number) => `${f.n(cost)} Energie`,
  "tech.refundsEnergy": (f: Fmt, amount: number) => `Erstattet ${f.n(amount)} Energie`,
  "tech.resetFor": (f: Fmt, cost: number) => `Alle Upgrades zurücksetzen · ${f.n(cost)} Credits`,
  "tech.resetConfirmDetail": (f: Fmt, cost: number, refund: number) =>
    `${f.n(cost)} Credits ausgeben, um jedes Upgrade auf Stufe 0 zurückzusetzen und ${f.n(refund)} Energie zu erstatten.`,

  // Kommandozentrale, der Rest.
  "cc.apply": "Anwenden",
  "cc.addFilter": "Filter hinzufügen",
  "cc.chooseFilterPlaceholder": "Filter wählen …",
  "cc.mapSelection": "Kartenauswahl",
  "cc.useMapSelection": "Kartenauswahl übernehmen",
  "cc.daysLeft": (f: Fmt, days: number) =>
    `noch ${f.n(days)} ${f.plural(days, "Tag", "Tage")}`,
  "cc.haveCredits": (f: Fmt, credits: number) =>
    `Du hast ${f.n(credits)} Credits. Mehr gibt es im Anpassen-Panel.`,
  "cc.rentBlurb": (
    f: Fmt,
    monthCredits: number,
    monthDays: number,
    dayCredits: number,
    dayDays: number,
  ) =>
    `Die Kommandozentrale wählt Planeten, Sonnen, Schwarze Löcher und Basen nach Bedingung aus und ` +
    `wendet eine Aktion auf alle davon an. ${f.n(monthCredits)} Credits für ${f.n(monthDays)} ` +
    `Tage, oder ${f.n(dayCredits)} Credits für ${f.n(dayDays)} ${f.plural(dayDays, "Tag", "Tage")}. ` +
    `Automatisierungen, die du damit einrichtest, laufen nach Ablauf des Abos weiter.`,
  "cc.rentFor": (f: Fmt, credits: number, days: number) =>
    `Mieten · ${f.n(credits)} Credits · ${f.n(days)} ${f.plural(days, "Tag", "Tage")}`,
  "cc.renewFor": (f: Fmt, credits: number, days: number) =>
    `Verlängern · ${f.n(credits)} Credits · ${f.n(days)} ${f.plural(days, "Tag", "Tage")}`,
  "cc.rentDetail": (f: Fmt, credits: number, days: number) =>
    `${f.n(credits)} Credits für ${f.n(days)} ${f.plural(days, "Tag", "Tage")} Zugang zur ` +
    `Kommandozentrale.`,
  "cc.renewDetail": (f: Fmt, credits: number, days: number, daysLeft: number) =>
    `${f.n(credits)} Credits legen ${f.n(days)} ${f.plural(days, "Tag", "Tage")} zu den ` +
    `${f.n(daysLeft)} verbleibenden dazu.`,
  "cc.tally": (f: Fmt, matched: number, total: number, noun: string, changing: number) =>
    `${f.n(matched)} von ${f.n(total)} ${noun} passend · ${f.n(changing)} ${f.plural(changing, "ändert", "ändern")} sich`,
  "cc.skippedBelowFloor": (f: Fmt, skipped: number) =>
    `${f.n(skipped)} übersprungen: zu klein zum Landen oder vom Kleinschwarm-Kontingent zurückgehalten`,
  "cc.countedFirst": (f: Fmt, limit: number, noun: string) =>
    `Nur die ersten ${f.n(limit)} ${noun} gezählt; die echten Zahlen sind höher.`,

  // Karte und geteilte Bedienelemente.
  "rim.box": "Auswahl",
  "rim.cursor": "Cursor",
  "canvas.cursorHelp": "Kartencursor (M): Pfeiltasten springen von Körper zu Körper und lesen jeden vor",
  "rim.boxAdd": "Rahmen+",
  "canvas.boxSelectHelp":
    "Rahmenauswahl: über leeren Raum ziehen, um eigene Planeten zu wählen (B), oder deine Sonnen oder Schwarzen Löcher, wenn der Rahmen keinen Planeten hält. Shift halten fügt zur Auswahl hinzu.",
  "canvas.boxSelectAddHelp":
    "Rahmenauswahl, hinzufügend: jeder Rahmen erweitert die Auswahl, statt sie zu ersetzen.",
  "rim.linesAll": "Linien",
  "rim.linesSwarms": "Schwärme",
  "rim.linesNone": "Aus",
  "canvas.linesAllHelp": "Linien: Automationen und Schwärme werden gezeichnet. Klicken blendet Automationslinien aus.",
  "canvas.linesSwarmsHelp": "Linien: nur fliegende Schwärme werden gezeichnet. Klicken blendet alle Linien aus.",
  "canvas.linesNoneHelp": "Linien: ausgeblendet. Schwärme zeigen nur Spitze und Anzahl. Klicken zeigt alle Linien.",
  "canvas.tapTargetToSend": "Ziel antippen zum Senden",
  "rim.zoomIn": "Zoom+",
  "rim.zoomOut": "Zoom−",
  "canvas.zoomInHelp": "Vergrössern (+). Gedrückt halten, um weiter zu zoomen.",
  "canvas.zoomOutHelp": "Verkleinern (-). Gedrückt halten, um weiter zu zoomen.",
  "radial.baseUpgradeCost": (f: Fmt, held: number, cost: number) =>
    `${f.n(held)} / ${f.n(cost)} Supersonden`,
  "canvas.raiseBaseTitle": "Basis errichten?",
  "canvas.raiseBaseDetail":
    "Das errichtet eine Basis der Stufe 1 auf dieser Zelle. Das kostet nichts, enthält keine Supersonden und bringt nichts, bis du sie versorgst. Während sie leer ist, kann jede gegnerische Fracht sie erobern.",
  "canvas.raiseBaseConfirm": "Errichten",
  "canvas.abandonBaseTitle": "Diese Basis aufgeben?",
  "canvas.abandonBaseDetailEmpty":
    "Die Basis wird entfernt und ihre Zelle frei. Du kannst sofort eine neue errichten.",
  "canvas.abandonBaseDetailSupplied":
    "Die Basis wird neutral und ihre Supersonden sind verloren. Sie zahlt niemandem etwas und verschwindet, sobald sie leer ist.",
  "canvas.abandonBaseConfirm": "Aufgeben",
  "flash.raiseNoModifiers": "Eine Basis zu errichten verbraucht keine Sonden. Ohne Taste loslassen.",
  "canvas.collapseBlackHole": "Schwarzes Loch kollabieren lassen",
  "canvas.collapseWarning": (f: Fmt, before: number, after: number) =>
    `Das zerstört die ganze Galaxie, jeden Planeten und jede Sonne darin, deine eigenen eingeschlossen. Du steigst eine Prestigestufe auf: Jede deiner Sonnen bringt dauerhaft und überall ${f.n(after)} statt ${f.n(before)} Energie pro Minute. Jedes Clanmitglied mit einer Sonne in dieser Galaxie steigt ebenfalls auf.`,
  "common.cancel": "Abbrechen",
  "common.close": "Schliessen",
  "install.iosHelp":
    "Tippe auf Teilen in der Browserleiste und dann auf Zum Home-Bildschirm.",

  // Verbindungsstatus, im Spiel angezeigt, während der Socket unten ist. Nicht auf dem
  // Startbildschirm, der eine eigene Statuszeile direkt anhand von ConnectPhase hat.
  "conn.reconnecting":
    "Verbindung wird wiederhergestellt. Was du siehst, ist der Stand vor dem Abbruch, und nichts, was du tust, wird gesendet.",
  "conn.offline":
    "Keine Verbindung. Was du siehst, ist der Stand vor dem Abbruch, und nichts, was du tust, wird gesendet.",
  // ── Relative Zeit ──────────────────────────────────────────────────────────────
  "time.justNow": "gerade eben",
  "time.minutesAgo": (f: Fmt, n: number) => `vor ${f.n(n)} Min.`,
  "time.hoursAgo": (f: Fmt, n: number) => `vor ${f.n(n)} Std.`,
  "time.daysAgo": (f: Fmt, n: number) => `vor ${f.n(n)} T.`,

  // ── Ereignisse: Titel ──────────────────────────────────────────────────────────
  "log.title.attacked": "Planet angegriffen",
  "log.title.base_raised": "Basis errichtet",
  "log.title.base_lost": "Basis ruhend",
  "log.title.base_expired": "Basis entfernt",
  "log.title.base_module": "Modul gebaut",
  "log.built.refinery": "Raffinerie gebaut",
  "log.built.generator": "Zu Generator aufgewertet",
  "log.built.reactor": "Zu Reaktor aufgewertet",
  "log.built.beacon": "Leuchtfeuer gebaut",
  "log.built.array": "Zu Array aufgewertet",
  "log.built.projector": "Zu Projektor aufgewertet",
  "log.built.shipyard": "Werft gebaut",
  "log.built.warpGate": "Zu Warptor aufgewertet",
  "log.built.bastion": "Bastion gebaut",
  "log.built.citadel": "Zu Zitadelle aufgewertet",

  // Base modules: the Build panel
  "module.refinery": "Raffinerie",
  "module.generator": "Generator",
  "module.reactor": "Reaktor",
  "module.beacon": "Leuchtfeuer",
  "module.array": "Array",
  "module.projector": "Projektor",
  "module.shipyard": "Werft",
  "module.warpGate": "Warptor",
  "module.bastion": "Bastion",
  "module.citadel": "Zitadelle",
  "build.line.energy": "Energie",
  "build.line.radius": "Radius",
  "build.line.launch": "Start",
  "build.line.defence": "Verteidigung",
  "build.title": (f: Fmt, name: string, level: number) => `${name}, Stufe ${f.n(level)}`,
  "build.baseFallback": "Basis",
  "build.slotsUsed": (f: Fmt, used: number, total: number) => `${f.n(used)} von ${f.n(total)} Plätzen belegt`,
  "build.economy": (f: Fmt, burn: number, pay: number) => `Verbraucht ${f.n(burn)}, liefert ${f.n(pay)} Energie pro Minute`,
  "build.nothing": "Nichts gebaut",
  "build.effect.energy": (f: Fmt, n: number) => `${f.n(n)} Energie pro Minute`,
  "build.effect.radius": (f: Fmt, r: number) => `Technologieradius ${f.n(r)}`,
  "build.effect.shipyard": "Startet Supersonden auf Sonnen und Schwarze Löcher",
  "build.effect.warpGate": "Starts können durch jedes befreundete Warptor springen",
  "build.effect.defence": (f: Fmt, mult: number) => `Garnison zählt x${f.n(mult)} gegen Angreifer`,
  "build.action.build": (f: Fmt, step: string, slots: number) =>
    `${step} bauen (${f.n(slots)} ${f.plural(slots, "Platz", "Plätze")})`,
  "build.action.upgrade": (f: Fmt, step: string, delta: number) =>
    `Zu ${step} aufwerten (+${f.n(delta)} ${f.plural(delta, "Platz", "Plätze")})`,
  "build.complete": "Vollständig",
  "build.reason.slots": (f: Fmt, missing: number, level: number) =>
    `Braucht ${f.n(missing)} ${f.plural(missing, "Platz", "Plätze")} mehr, Basis auf Stufe ${f.n(level)} aufwerten`,
  "build.reason.full": (f: Fmt, missing: number, max: number) =>
    `Braucht ${f.n(missing)} ${f.plural(missing, "Platz", "Plätze")} mehr, als eine Basis der Stufe ${f.n(max)} hat`,
  "build.reason.supply": "Zuerst die Basis versorgen",
  "build.confirmTitle": (_f: Fmt, step: string, name: string) => `${step} auf ${name} bauen?`,
  "build.confirmDetail": (f: Fmt, slots: number) =>
    `Belegt insgesamt ${f.n(slots)} ${f.plural(slots, "Platz", "Plätze")} und lässt sich nicht entfernen.`,
  "build.confirm": "Bauen",
  "build.legacyNote": (f: Fmt, energy: number, radius: number) =>
    `Diese Basis läuft noch nach den alten Regeln: ${f.n(energy)} Energie pro Minute, Radius ${f.n(radius)}. Das erste Modul stellt sie auf Module um, alle Plätze sind dann leer.`,

  // Clan markers
  "marker.title": "Clan-Markierung",
  "marker.attack": "Angriff",
  "marker.defend": "Verteidigung",
  "marker.supply": "Versorgung",
  "marker.clear": "Entfernen",
  "log.title.clan_marker": "Clan-Markierung",
  "log.clanMarker.attack": (_f: Fmt, name: string) => `${name} hat einen Himmelskörper als Angriffsziel markiert`,
  "log.clanMarker.defend": (_f: Fmt, name: string) => `${name} hat einen Himmelskörper als Verteidigungsziel markiert`,
  "log.clanMarker.supply": (_f: Fmt, name: string) => `${name} hat einen Himmelskörper als Versorgungsziel markiert`,
  // Non-aggression pacts between clans (ClanPactsSection, nap.ts).
  "clan.pacts": "Nichtangriffspakte",
  "clan.pactsEmpty": "Keine Pakte.",
  "clan.pactClanPlaceholder": "Clan für einen Pakt",
  "clan.pactOffer": "Pakt anbieten",
  "clan.pactAccept": "Annehmen",
  "clan.pactDecline": "Ablehnen",
  "clan.pactWithdraw": "Zurückziehen",
  "clan.pactCancel": "Pakt kündigen",
  "clan.pactRenew": "Verlängerung anbieten",
  "clan.pact.offeredByUs": "Angeboten, wartet auf Antwort",
  "clan.pact.offeredToUs": "Bietet deinem Clan einen Pakt an",
  "clan.pact.inForce": "In Kraft",
  "clan.pact.ending": (f: Fmt, h: number) => `Gekündigt, gilt noch ${f.n(h)} ${f.plural(h, "Stunde", "Stunden")}`,
  "clan.pact.renewalByUs": (f: Fmt, h: number) => `Gekündigt, noch ${f.n(h)} ${f.plural(h, "Stunde", "Stunden")}. Verlängerung angeboten`,
  "clan.pact.renewalToUs": (f: Fmt, h: number) => `Gekündigt, noch ${f.n(h)} ${f.plural(h, "Stunde", "Stunden")}. Sie bieten eine Verlängerung an`,
  "clan.error.clanNotFound": "Kein Clan mit diesem Namen.",
  "clan.error.ownClan": "Das ist dein eigener Clan.",
  "fail.pactOffer": "Paktangebot abgelehnt.",
  "fail.pactAccept": "Der Pakt konnte nicht angenommen werden.",
  "fail.pactCancel": "Der Pakt konnte nicht gekündigt werden.",
  "fail.pactAttackInFlight": "Nicht, solange ein Schwarm des einen Clans zum anderen unterwegs ist.",
  "fail.clanJoinPactFlight": "Beitritt nicht möglich, solange ein Schwarm zwischen dir und einem Paktpartner des Clans unterwegs ist.",
  "confirm.pactCancelTitle": (_f: Fmt, name: string) => `Pakt mit ${name} kündigen`,
  "confirm.pactCancelDetail": (f: Fmt, h: number) => `Beide Clans bleiben ${f.n(h)} ${f.plural(h, "Stunde", "Stunden")} gebunden. Danach können beide Seiten einander angreifen.`,
  "nap.sendRefused": "Ein Nichtangriffspakt verbietet, Sonden zu diesem Spieler zu schicken.",
  "log.title.clan_nap": "Nichtangriffspakt",
  "log.napOffered": (_f: Fmt, who: string, from: string, to: string) => `${who} (${from}) hat ${to} einen Pakt angeboten`,
  "log.napAccepted": (_f: Fmt, who: string, clan: string, other: string) => `${who} (${clan}) hat den Pakt mit ${other} angenommen`,
  "log.napCancelled": (f: Fmt, who: string, clan: string, other: string, hours: string) => `${who} (${clan}) hat den Pakt mit ${other} gekündigt. Er gilt noch ${f.n(+hours)} ${f.plural(+hours, "Stunde", "Stunden")}`,
  "log.napOfferDropped": (_f: Fmt, who: string, clan: string, other: string) => `${who} (${clan}) hat das Paktangebot mit ${other} verworfen`,
  "log.napOfferDisbanded": (_f: Fmt, clan: string) => `Das Paktangebot mit ${clan} ist hinfällig: Der Clan wurde aufgelöst`,
  "log.napClanDisbanded": (f: Fmt, clan: string, hours: string) => `${clan} wurde aufgelöst. Der Pakt mit diesem Clan gilt noch ${f.n(+hours)} ${f.plural(+hours, "Stunde", "Stunden")}`,
  "log.napEnded": (_f: Fmt, a: string, b: string) => `Der Pakt zwischen ${a} und ${b} ist beendet`,
  "log.napSwarmLost": (f: Fmt, owner: string, n: string) => `Ein Schwarm von ${f.n(+n)} ging bei ${owner} verloren: eure Clans haben einen Pakt`,
  "log.napSwarmTurnedAway": (f: Fmt, sender: string, n: string) => `Ein Schwarm von ${f.n(+n)} von ${sender} ging verloren: eure Clans haben einen Pakt`,
  "clan.markers": "Markierungen",
  "clan.markersEmpty": "Keine Markierungen gesetzt.",
  "clan.markerRow": (f: Fmt, kind: string, body: string, name: string, minutes: number) =>
    `${kind}: ${body}, gesetzt von ${name}, noch ${f.n(minutes)} Min.`,

  // Warp Gate jumps in the send dial
  "jump.label": "Sprung über",
  "jump.none": "Keiner, direkt fliegen",
  "jump.gate": (_f: Fmt, gate: string, owner: string) => `${gate} (${owner})`,
  "jump.loss": (f: Fmt, pct: number) => `${f.n(pct)}% gehen beim Sprung verloren`,
  "jump.lossToll": (f: Fmt, pct: number, toll: number) => `${f.n(pct)}% gehen beim Sprung verloren, dann ${f.n(toll)}% an der Grenze`,
  "logs.group.bases": "Basen",
  "log.baseRaised": "Basis errichtet",
  "log.baseLost": "Basis den Supersonden ausgegangen und ruhend",
  "log.baseExpired": "Basis war zu lange leer und wurde entfernt",
  "log.capturedBase": "Herrenlose Basis eingenommen",
  "log.gaveBase": (f: Fmt, count: string, name: string) => `${f.n(Number(count))} Basis/Basen an ${name} übergeben`,
  "log.receivedBase": (f: Fmt, count: string, name: string) => `${f.n(Number(count))} Basis/Basen von ${name} erhalten`,
  "log.title.conquered": "Planet erobert",
  "log.title.lost": "Planet verloren",
  "log.title.supported": "Planet unterstützt",
  "log.title.incoming": "Angriff im Anflug",
  "log.title.sun_attacked": "Sonne angegriffen",
  "log.title.sun_conquered": "Sonne erobert",
  "log.title.sun_lost": "Sonne verloren",
  "log.title.sun_supported": "Sonne unterstützt",
  "log.title.sun_incoming": "Angriff auf Sonne im Anflug",
  "log.title.bh_attacked": "Schwarzes Loch angegriffen",
  "log.title.bh_conquered": "Schwarzes Loch erobert",
  "log.title.bh_lost": "Schwarzes Loch verloren",
  "log.title.bh_supported": "Schwarzes Loch unterstützt",
  "log.title.bh_incoming": "Angriff auf Schwarzes Loch im Anflug",
  "log.title.bh_unstable": "Schwarzes Loch instabil",
  "log.title.bh_collapsed": "Galaxie kollabiert",
  "log.title.clan_invite": "Clan-Einladung",
  "log.title.clan_joined": "Clan beigetreten",
  "log.title.clan_kicked": "Aus Clan entfernt",
  "log.title.gave": "Verschenkt",
  "log.title.received": "Erhalten",
  "log.title.meteorite": "Meteorit eingesammelt",
  "log.title.referral": "Einladung belohnt",
  "log.title.command": "Kommandozentrale",
  "log.title.default": "Ereignis",

  // ── Ereignisse: Texte ──────────────────────────────────────────────────────────
  "log.incoming": (f: Fmt, name: string, probes: string) =>
    `${name} hat ${f.n(+probes)} ${f.plural(+probes, "Sonde", "Sonden")} gestartet`,
  "log.sunIncoming": (f: Fmt, name: string, probes: string) =>
    `${name} hat ${f.n(+probes)} ${f.plural(+probes, "Sonde", "Sonden")} auf deine Sonne gestartet`,
  "log.bhIncoming": (f: Fmt, name: string, probes: string) =>
    `${name} hat ${f.n(+probes)} ${f.plural(+probes, "Supersonde", "Supersonden")} auf das Schwarze Loch gestartet`,

  "log.sentProbes": (f: Fmt, name: string, n: string) =>
    `${name} hat ${f.n(+n)} ${f.plural(+n, "Sonde", "Sonden")} geschickt`,
  "log.sentSuperProbes": (f: Fmt, name: string, n: string) =>
    `${name} hat ${f.n(+n)} ${f.plural(+n, "Supersonde", "Supersonden")} geschickt`,
  "log.sentMegaprobes": (f: Fmt, name: string, n: string) =>
    `${name} hat ${f.n(+n)} ${f.plural(+n, "Megasonde", "Megasonden")} geschickt`,

  "log.repeat": (f: Fmt, sentence: string, n: string) => `${sentence} (${f.n(+n)}-mal)`,

  "log.takenFrom": (_f: Fmt, name: string) => `${name} abgenommen`,
  "log.lostTo": (_f: Fmt, name: string) => `An ${name} verloren`,
  "log.capturedNeutralPlanet": "Neutralen Planeten eingenommen",
  "log.capturedNeutralSun": "Neutrale Sonne mit Supersonden eingenommen",
  "log.capturedNeutralBlackHole": "Neutrales Schwarzes Loch eingenommen",
  "log.blackHoleUnstable": (f: Fmt, hours: string) =>
    `Zehrt seine Garnison auf. Noch ${f.n(+hours)} ${f.plural(+hours, "Stunde", "Stunden")} bei aktueller Rate`,
  "log.blackHoleCollapsed":
    "Garnison aufgebraucht. Die Galaxie ist kollabiert und hat niemandem etwas ausgezahlt",
  "log.collapsePrestige": (f: Fmt, rate: string) =>
    `+1 Prestige. Jede Sonne in deinem Besitz bringt jetzt ${f.n(+rate)} Energie pro Minute`,
  "log.sunConqueredFrom": (_f: Fmt, name: string) =>
    `Mit Supersonden von ${name} erobert`,
  "log.sunLostTo": (_f: Fmt, name: string) => `An Supersonden-Angriff von ${name} verloren`,

  "log.meteorite": (f: Fmt, credits: string) =>
    `+${f.n(+credits)} ${f.plural(+credits, "Credit", "Credits")}`,
  "log.referral": (f: Fmt, name: string, energy: string, credits: string) =>
    `${name} hat ${f.n(+energy)} Energie erreicht. +${f.n(+credits)} ${f.plural(+credits, "Credit", "Credits")}`,

  "log.clanInvite": (_f: Fmt, clan: string, sender: string) => `${clan} — ${sender}`,
  "log.clanJoined": (_f: Fmt, joiner: string, clan: string) => `${joiner} — ${clan}`,
  "log.clanKicked": (_f: Fmt, clan: string, leader: string) => `${clan} — ${leader}`,

  // Ein Paar von Log-Typen deckt alle drei Körper ab, deshalb steckt der Körper im
  // Schlüssel statt in einem Argument: nur so steht das Substantiv dort, wo die jeweilige
  // Sprache es haben will.
  "log.gavePlanet": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "Planet", "Planeten")} an ${name} übergeben`,
  "log.receivedPlanet": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "Planet", "Planeten")} von ${name} erhalten`,
  "log.gaveSun": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "Sonne", "Sonnen")} an ${name} übergeben`,
  "log.receivedSun": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "Sonne", "Sonnen")} von ${name} erhalten`,
  "log.gaveBlackHole": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "Schwarzes Loch", "Schwarze Löcher")} an ${name} übergeben`,
  "log.receivedBlackHole": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "Schwarzes Loch", "Schwarze Löcher")} von ${name} erhalten`,

  "log.command": (f: Fmt, subject: string, changed: string, matched: string) =>
    `${f.n(+changed)} ${subjectNoun(f, subject, +changed)} geändert von ${f.n(+matched)} passenden`,
  "log.commandSkipped": (
    f: Fmt,
    subject: string,
    changed: string,
    matched: string,
    skipped: string,
  ) =>
    `${f.n(+changed)} ${subjectNoun(f, subject, +changed)} geändert von ${f.n(+matched)} passenden, ${f.n(+skipped)} übersprungen, da zu klein zum Landen oder zurückgehalten`,
  "log.commandOutOfCpu": (
    f: Fmt,
    subject: string,
    changed: string,
    matched: string,
    skipped?: string,
  ) =>
    `${de["log.command"](f, subject, changed, matched)}, angehalten, als die CPU ausging${skipped && +skipped > 0 ? `, ${f.n(+skipped)} übersprungen, da zu klein zum Landen oder zurückgehalten` : ""}`,

  // ── Abgelehnte Aktionen und Bestätigungen ─────────────────────────────────────────
  "common.cannotUndo": "Mir ist bewusst, dass dies nicht rückgängig gemacht werden kann.",
  "fail.clanCreate": "Der Clan konnte nicht gegründet werden. Der Name ist vielleicht vergeben.",
  "fail.clanLeave": "Der Clan konnte nicht verlassen werden.",
  "fail.clanDisband": "Der Clan konnte nicht aufgelöst werden.",
  "fail.clanJoin": (f: Fmt, max: number) =>
    `Beitritt fehlgeschlagen. Ein Clan hat höchstens ${f.n(max)} Mitglieder, dieser ist vielleicht voll.`,
  "fail.skipTutorial": "Das Tutorial konnte nicht übersprungen werden.",
  "fail.clanDecline": "Die Einladung konnte nicht abgelehnt werden.",
  "fail.clanInvite": "Einladung abgelehnt. Der Clan ist vielleicht voll, oder der Spieler ist schon eingeladen oder in einem Clan.",
  "fail.clanWithdraw": "Die Einladung konnte nicht zurückgezogen werden.",
  "fail.clanRole": "Die Rolle konnte nicht geändert werden.",
  "fail.clanKick": "Der Spieler konnte nicht aus dem Clan entfernt werden.",
  "fail.chatSend": "Nachricht nicht gesendet.",
  "fail.chatTooFast": "Zu schnell gesendet. Warte ein paar Sekunden.",
  "fail.chatDuplicate": "Diese Nachricht hast du gerade gesendet.",
  "fail.cosmetic": "Die Änderung konnte nicht übernommen werden.",
  "fail.emote": "Emote abgelehnt.",
  "fail.star": "Markierung konnte nicht geändert werden.",
  "fail.purchase": "Kauf abgelehnt. Es wurden keine Credits ausgegeben.",
  "fail.checkout": "Die Zahlung konnte nicht geöffnet werden. Versuche es noch einmal.",
  "fail.techUpgrade": "Upgrade abgelehnt. Es wurde keine Energie ausgegeben.",
  "fail.techReset": "Zurücksetzen abgelehnt. Es wurden keine Credits ausgegeben.",
  "fail.setting": "Die Einstellung konnte nicht gespeichert werden.",
  "fail.upgrade": "Upgrade abgelehnt.",
  "fail.abandon": "Aufgeben abgelehnt.",
  "fail.build": "Bauen abgelehnt.",
  "fail.jump": "Sprung abgelehnt.",
  "fail.send": "Senden abgelehnt.",
  "fail.marker": "Markierung abgelehnt.",
  "fail.collapse": "Kollaps abgelehnt. Es wurde nichts zerstört.",
  "fail.give": "Übergabe abgelehnt. Nichts hat den Besitzer gewechselt.",
  "fail.rent": "Kauf der Kommandozentrale abgelehnt. Es wurden keine Credits ausgegeben.",
  "fail.boost": "Kauf des Boosts abgelehnt. Es wurden keine Credits ausgegeben.",
  "fail.presetDelete": (_f: Fmt, name: string) => `"${name}" konnte nicht gelöscht werden.`,
  "confirm.disbandTitle": "Clan auflösen",
  "confirm.disbandDetail": (_f: Fmt, name: string) => `${name} wird mit allen offenen Einladungen gelöscht, und alle Mitglieder verlassen den Clan. Sonnen, die ihr gemeinsam gehalten habt, werden neu geprüft und können den Besitzer wechseln.`,
  "confirm.leaveTitle": "Clan verlassen",
  "confirm.leaveDetail": (_f: Fmt, name: string) => `Du verlässt ${name}. Für einen erneuten Beitritt brauchst du eine neue Einladung. Sonnen, die du mit den Mitgliedern gemeinsam hältst, werden neu geprüft und können den Besitzer wechseln.`,
  "confirm.kickTitle": (_f: Fmt, name: string) => `${name} aus dem Clan werfen`,
  "confirm.kickDetail": "Für einen erneuten Beitritt braucht es eine neue Einladung. Sonnen, die ihr gemeinsam haltet, werden neu geprüft und können den Besitzer wechseln.",
  "confirm.presetDeleteDetail": "Die Vorlage und ihr Zeitplan werden entfernt.",
  "common.delete": "Löschen",

  // ── Gründe für deaktivierte Knöpfe ────────────────────────────────────────────────
  "skins.notEnoughCredits": (f: Fmt, price: number, have: number) => `Braucht ${f.n(price)} Credits. Du hast ${f.n(have)}.`,

  // ── Probleme mit Push-Benachrichtigungen ──────────────────────────────────────────
  "logs.pushDenied": "Benachrichtigungen sind für diese Seite in den Browser-Einstellungen blockiert.",
  "logs.pushFailed": "Benachrichtigungen konnten nicht aktiviert werden. Versuche es noch einmal.",

  // ── Ergebnis in der Kommandozentrale ──────────────────────────────────────────────────
  "cc.ran": (_f: Fmt, action: string) => `"${action}" ist gelaufen. Was es geändert hat, steht unter Ereignisse.`,
  "cc.runFailed": (_f: Fmt, action: string) => `"${action}" wurde abgelehnt. Nichts wurde geändert, keine CPU verbraucht.`,

  // ── Neue Schlüssel ─────────────────────────────────────────────────────────────────
  "select.count": (f: Fmt, n: number, noun: string) => `${f.n(n)} ${noun} gewählt`,
  "clan.sentInvites": "Gesendete Einladungen",
  "clan.full": (f: Fmt, max: number) => `Der Clan ist voll (${f.n(max)} Mitglieder).`,
  "installPrompt.dontShow": "Nicht mehr zeigen",
  "shortcuts.title": "Tastatur und Maus",
  "shortcuts.open": "Tasten",
  "shortcuts.pan": "WASD, oder Pfeiltasten ausserhalb des Kartencursor-Modus: Kamera verschieben",
  "shortcuts.zoom": "Plus und Minus, oder Mausrad: zoomen",
  "shortcuts.box": "B: Rahmenauswahl an oder aus. Shift beim Ziehen fügt zur Auswahl hinzu",
  "shortcuts.ctrlDrag": "Ctrl oder Cmd und ziehen: Rahmenauswahl ohne den Modus, fügt immer hinzu",
  "shortcuts.digits": "0 bis 9 während eines Starts: 10% bis 90% senden, 0 sendet alles",
  "shortcuts.exact": "C beim Ziehen eines Starts: genau so viel senden, dass das Ziel erobert oder aufgestuft wird",
  "shortcuts.defend": "G beim Ziehen eines Starts auf einen eigenen Planeten: genau so viel senden, dass er gegen alle anfliegenden feindlichen Schwärme hält",
  "shortcuts.space": "Leertaste beim Ziehen eines Starts: eine Automatisierung setzen statt einmal zu starten",
  "shortcuts.escape": "Escape: den obersten Dialog, das Panel oder Menü schliessen, danach die Auswahl leeren",
  "shortcuts.clearClick": "Doppelklick auf leeren Raum: die Auswahl leeren",
  "shortcuts.enemy": "Klick auf einen feindlichen Himmelskörper: öffnet die Karte seines Besitzers",
  "shortcuts.help": "?: diese Liste anzeigen",
  "shortcuts.mapFocus": "M, Tab oder die Cursor-Schaltfläche: Kartencursor-Modus an oder aus. Pfeiltasten springen dann von Körper zu Körper und lesen jeden vor",
  "shortcuts.mapShift": "Shift und eine Pfeiltaste auf der Karte: nur zu Körpern desselben Besitzers springen",
  "shortcuts.mapPages": "Bild auf und Bild ab auf der Karte: durch die eigenen Körper springen. Pos1 springt zum stärksten",
  "shortcuts.mapInfo": "R auf der Karte: was in der Nähe liegt, nach Himmelsrichtung. L: wo dies in der Galaxie liegt. I: eingehende Angriffe",
  "shortcuts.mapSend": "Leertaste im Kartencursor-Modus: den Körper zur Auswahl hinzufügen oder daraus entfernen. Enter: tut, was ein Tippen dort täte, und sendet die Auswahl, wenn eine besteht",
  "a11y.mapRole": "Galaxie-Karte",
  "a11y.mapCursorLabel": "Galaxie-Karte. Drücke M für den Kartencursor: Pfeiltasten springen zwischen Körpern, R liest die Umgebung vor, L wo du bist, I eingehende Angriffe. Leertaste wählt aus, Enter handelt. Fragezeichen listet alle Tasten auf.",
  "cursor.on": "Kartencursor an.",
  "cursor.off": "Kartencursor aus.",
  "cursor.empty": "Hier ist noch nichts geladen. Versuche eine Pfeiltaste oder Pos1.",
  "cursor.dir.n": "Norden",
  "cursor.dir.ne": "Nordosten",
  "cursor.dir.e": "Osten",
  "cursor.dir.se": "Südosten",
  "cursor.dir.s": "Süden",
  "cursor.dir.sw": "Südwesten",
  "cursor.dir.w": "Westen",
  "cursor.dir.nw": "Nordwesten",
  "cursor.rel.self": "eigen",
  "cursor.rel.ally": "verbündet",
  "cursor.rel.enemy": "feindlich",
  "cursor.rel.neutral": "neutral",
  "cursor.bodyHead": (_f: Fmt, relation: string, kind: string) => `${kind} (${relation})`,
  "cursor.level": (f: Fmt, level: number) => `Stufe ${f.n(level)}`,
  "cursor.owner": (_f: Fmt, name: string) => `Besitzer ${name}`,
  "cursor.step": (f: Fmt, dir: string, cells: number, body: string) =>
    `${dir}, ${f.n(cells)} ${f.plural(cells, "Zelle", "Zellen")}: ${body}`,
  "cursor.nothing": (_f: Fmt, dir: string) => `Im ${dir} ist noch nichts geladen. Die Ansicht bewegt sich nach ${dir}.`,
  "cursor.noOwn": "Du besitzt nichts auf der Karte.",
  "cursor.radarHead": (f: Fmt, radius: number) => `Im Umkreis von ${f.n(radius)} Zellen`,
  "cursor.radarEmpty": (f: Fmt, radius: number) => `Im Umkreis von ${f.n(radius)} Zellen ist nichts geladen.`,
  "cursor.radarSector": (f: Fmt, dir: string, counts: string, nearest: number) =>
    `${dir}: ${counts}, nächster in ${f.n(nearest)} ${f.plural(nearest, "Zelle", "Zellen")}`,
  "cursor.radar.self": (f: Fmt, n: number) => `${f.n(n)} eigene`,
  "cursor.radar.ally": (f: Fmt, n: number) => `${f.n(n)} verbündete`,
  "cursor.radar.enemy": (f: Fmt, n: number) => `${f.n(n)} feindliche`,
  "cursor.radar.neutral": (f: Fmt, n: number) => `${f.n(n)} neutrale`,
  "cursor.whereGalaxy": (f: Fmt, cells: number, dir: string, galaxy: bigint, toEdge: number) =>
    `Galaxie ${f.n(galaxy)}, ${f.n(cells)} Zellen im ${dir} des Zentrums, ${f.n(toEdge)} Zellen vor dem Rand`,
  "cursor.whereCentre": (f: Fmt, galaxy: bigint, toEdge: number) =>
    `Das Zentrum von Galaxie ${f.n(galaxy)}, ${f.n(toEdge)} Zellen vom Rand entfernt`,
  "cursor.whereDeep": (f: Fmt, galaxy: bigint, toEdge: number, dir: string) =>
    `Leerer Raum. Der Rand von Galaxie ${f.n(galaxy)} liegt ${f.n(toEdge)} Zellen Richtung ${dir}`,
  "cursor.whereNowhere": "Leerer Raum, keine Galaxie geladen",
  "cursor.nearestOwn": (f: Fmt, cells: number, dir: string) =>
    `Dein nächster Körper ist ${f.n(cells)} ${f.plural(cells, "Zelle", "Zellen")} entfernt, Richtung ${dir}`,
  "cursor.incoming": (f: Fmt, n: number) => `${f.n(n)} feindliche ${f.plural(n, "Schwarm", "Schwärme")} im Anflug`,
  "cursor.incomingOne": (f: Fmt, probes: number, dir: string, seconds: number, target: string) =>
    `${f.n(probes)} aus dem ${dir}, Ankunft in ${f.duration(seconds * 1000)}${target ? ` bei ${target}` : ""}`,
  "cursor.incomingNone": "Keine feindlichen Schwärme im Anflug.",
  "cursor.cannotSend": "Die Auswahl kann hier nicht senden.",
  "cursor.outOfRange": "Ausserhalb der Reichweite der Auswahl.",
  "cursor.sendTime": (_f: Fmt, time: string) => `Ein Senden dauert ${time}`,
  "cursor.changedHands": (_f: Fmt, body: string) => `Besitzer gewechselt: ${body}`,
  "cursor.selection": (f: Fmt, n: number) => `${f.n(n)} ausgewählt`,
  "cursor.cannotSelect": "Dieser Körper kann nicht ausgewählt werden.",
  "cursor.noMenu": "Dieser Körper hat kein Menü.",

  // ── Auffindbarkeit ────────────────────────────────────────────────────────────────
  "skins.previewing": "Nur eine Vorschau. Gekauft oder angelegt wird erst mit einem Knopf.",
  "common.previousPage": "Vorherige Seite",
  "common.nextPage": "Nächste Seite",

  // ── Namen der Kosmetik ────────────────────────────────────────────────────────────
  "skins.none": "Keiner",

  // ── Angriffsrad ───────────────────────────────────────────────────────────────────
  "radial.send": "Senden",
  "radial.clearAutoTitle": "Automatisierung entfernen",
  "radial.clearAutoDetail": "Die Quellen senden nicht mehr von selbst an dieses Ziel. Über das Rad lässt es sich wieder setzen.",

  // ── Touch-Gesten ──────────────────────────────────────────────────────────────────
  "drop.cometFromSun": "Sonnenschwärme erreichen keinen Kometen. Sende von einem Planeten.",
  "drop.blackHoleFromPlanet": "Planeten erreichen kein Schwarzes Loch. Sende von einer Sonne.",
  "drop.baseFromSun": "Sonnenschwärme erreichen keine Basis. Sende von einem Planeten.",
  "drop.planetFromSun": "Sonnenschwärme erreichen nur Sonnen und Schwarze Löcher.",
  "drop.planetFromBase": "Eine Werft erreicht nur Sonnen, Schwarze Löcher und befreundete Warptore.",
  "toast.zoomInToLaunch": "Zoome hinein, um zu starten. So weit herausgezoomt verschiebt Ziehen die Karte.",
  "toast.tapTargetToSend": "Tippe auf den Planeten, zu dem die Sonden sollen. Nochmals auf diesen Planeten tippen bricht ab.",
  "radial.reinforce": "Verstärken",
  "canvas.tapToEditSelection": "ziehen zum Senden, eigene antippen zum Hinzufügen oder Entfernen",

  // ── Gründe für Touch ──────────────────────────────────────────────────────────────
  "select.allMaxed": "Alle ausgewählten Planeten sind auf der Höchststufe, es gibt nichts zu automatisieren.",
  "select.noAutoToClear": "Kein ausgewählter Körper hat eine Automatisierung zum Entfernen.",
  "logs.showOnMap": "Auf der Karte zeigen",

  // ── Gründe am Rad ─────────────────────────────────────────────────────────────────
  "radial.autoUnreachable": "Noch keine Automatisierung zu diesem Ziel: Seine Galaxie ist noch in ihrer Schutzfrist.",

  // ── Barrierefreiheit und Tastaturspiel ──────────────────────────────────────────────
  "a11y.withUnread": (_f: Fmt, name: string) => `${name}, ungelesen`,
  "a11y.guestAccount": (_f: Fmt, name: string) => `${name}, Gastkonto`,
  "a11y.mainNav": "Hauptmenü",
  "a11y.mapLabel": "Galaxie-Karte. Nutze das Fokus-Panel (F), um deine Planeten und Sonnen per Tastatur zu steuern.",
  "a11y.skipToFocus": "Zum Fokus-Panel springen",
  "a11y.rank": "Rang",
  "a11y.you": "(du)",
  "a11y.done": "erledigt",
  "a11y.bodyMenu": (_f: Fmt, kind: string) => `${kind}-Menü`,
  "a11y.sortedAsc": "aufsteigend sortiert",
  "a11y.sortedDesc": "absteigend sortiert",
  "a11y.dialSendLabel": "Sonden zum Senden",
  "a11y.dialThresholdLabel": "Automatisierungsschwelle",
  "a11y.dialThreshold": (f: Fmt, value: number, unit: string) => `${f.n(value)} ${unit}`,
  "a11y.dialExact": (f: Fmt, label: string, probes: number) => `${label}: ${f.n(probes)} Sonden`,
  "a11y.dialNothing": (f: Fmt, percent: number) => `${f.n(percent)}%, nichts kommt an`,
  "a11y.dialPercent": (f: Fmt, percent: number, sent: number, arriving: number, time: string) =>
    `${f.n(percent)}%, schickt ${f.n(sent)}, etwa ${f.n(arriving)} kommen an${time ? `, ${time} Reisezeit` : ""}`,
  "a11y.announceEvents": "Spielereignisse für Bildschirmleser vorlesen",
  "focus.actions": "Aktionen",
  "focus.actionsFor": (_f: Fmt, body: string) => `Aktionen für ${body}`,
  "focus.targets": "Ziele",
  "focus.targetsFor": (_f: Fmt, body: string) => `Ziele für ${body}`,
  "focus.selectBody": (_f: Fmt, body: string) => `${body} auswählen`,
  "focus.star": "Markieren",
  "focus.unstar": "Markierung entfernen",
  "focus.starBody": (_f: Fmt, body: string) => `${body} markieren`,
  "focus.unstarBody": (_f: Fmt, body: string) => `Markierung von ${body} entfernen`,
  "focus.starred": "markiert",
  "focus.filter.starred": "Nur markierte",
  "focus.selectAll": (_f: Fmt, count: string, noun: string) => `Alle ${count} passenden ${noun} auswählen`,
  "focus.deselectAll": (_f: Fmt, count: string, noun: string) => `Auswahl der ${count} passenden ${noun} aufheben`,
  "focus.showOnMap": (_f: Fmt, body: string) => `${body}, auf der Karte zeigen`,
  "focus.filters": "Filter",
  "focus.filters.active": "Filter (an)",
  "focus.filter.search": "ID oder Name",
  "focus.filter.minProbes": "Mindestens Sonden",
  "focus.filter.minLevel": "Stufe von",
  "focus.filter.maxLevel": "Stufe bis",
  "focus.filter.galaxy": "Galaxie",
  "focus.filter.galaxyAny": "Beliebig",
  "focus.filter.galaxyN": (_f: Fmt, id: string) => `Galaxie ${id}`,
  "focus.filter.auto": "Automatisierung",
  "focus.filter.clear": "Filter löschen",
  "focus.auto.any": "Beliebig",
  "focus.auto.upgradeOn": "Auto-Upgrade an",
  "focus.auto.upgradeOff": "Auto-Upgrade aus",
  "focus.auto.attackOn": "Auto-Angriff an",
  "focus.auto.attackOff": "Auto-Angriff aus",
  "focus.auto.relayOn": "Relais an",
  "focus.auto.relayOff": "Relais aus",
  "focus.count": (_f: Fmt, shown: string, total: string, noun: string) => `${shown} von ${total} ${noun}`,
  "focus.col.distance": "Ent.",
  "focus.bodies.noMatch": "Nichts passt auf den Filter.",
  "focus.targets.note": "Ziele in der Nähe dieses Körpers, die auf der Karte geladen sind, am nächsten zuerst.",
  "focus.targets.empty": "Noch nichts in Reichweite geladen.",
  "focus.targets.heading": "Ziele",
  "focus.targets.count": (_f: Fmt, n: string) => `${n} Ziele aufgelistet`,
  "focus.rel.self": (_f: Fmt, kind: string) => `Dein ${kind}`,
  "focus.rel.ally": (_f: Fmt, kind: string) => `Clan-${kind}`,
  "focus.rel.enemy": (_f: Fmt, kind: string) => `Feind-${kind}`,
  "focus.rel.neutral": (_f: Fmt, kind: string) => `Neutraler ${kind}`,
  "focus.target.garrison": (f: Fmt, probes: number) => `${f.n(probes)} Sonden`,
  "focus.target.distance": (f: Fmt, cells: number) => `${f.n(cells)} Zellen entfernt`,
  "focus.target.travel": (_f: Fmt, time: string) => `${time} Reisezeit`,
  "focus.target.toll": (f: Fmt, pct: number) => `${f.n(pct)}% verloren an der Grenze`,
  "focus.target.outOfRange": "außer Reichweite",
  "focus.target.takesIt": (f: Fmt, probes: number) => `${f.n(probes)} Sonden erobern es`,
  "focus.target.levelsUp": (f: Fmt, probes: number) => `${f.n(probes)} Sonden stufen es auf`,
  "focus.target.send": "Senden…",
  "focus.target.sendTo": (_f: Fmt, target: string) => `Senden zu ${target}`,

  // ── Moderation ────────────────────────────────────────────────────────────────────
  "panel.moderation": "Moderation",
  "mod.section": "Moderation",
  "mod.badge": "Mod",
  "mod.action": "Aktion",
  "mod.duration": "Dauer",
  "mod.reason": "Grund (Pflichtfeld)",
  "mod.needsSecond": "Braucht einen zweiten Moderator. Die Aktion läuft, sobald ein anderer Moderator zustimmt.",
  "mod.propose": "Vorschlagen",
  "mod.apply": "Ausführen",
  "mod.proposed": "Vorschlag gesendet. Er läuft, sobald ein anderer Moderator zustimmt.",
  "mod.done": "Erledigt.",
  "mod.failed": "Die Moderationsaktion ist fehlgeschlagen.",
  "mod.removeDetail": "Alles, was dieser Spieler besitzt, wird neutral, seine Automatisierungen und die Clan-Mitgliedschaft entfallen, und er wird dauerhaft gesperrt, ebenso seine E-Mail-Adresse und sein Gerät.",
  "mod.resetAutomationsDetail": "Löscht alle Relais- und Ausbau-Automatisierungen dieses Spielers und nimmt seine Kommandozentrale-Vorlagen aus dem Zeitplan.",
  "mod.kind.warn": "Verwarnen",
  "mod.kind.deleteChat": "Nachricht löschen",
  "mod.kind.resetName": "Namen zurücksetzen",
  "mod.kind.mute": "Stummschalten",
  "mod.kind.unmute": "Stummschaltung aufheben",
  "mod.kind.ban": "Sperren",
  "mod.kind.liftBan": "Sperre aufheben",
  "mod.kind.resetAutomations": "Automatisierungen zurücksetzen",
  "mod.kind.remove": "Aus dem Spiel entfernen",
  "mod.kind.grant": "Zum Moderator ernannt",
  "mod.kind.revoke": "Kein Moderator mehr",
  "mod.kind.dismissReports": "Meldungen verworfen",
  "mod.kind.unknown": "Unbekannte Aktion",
  "mod.proposals": "Warten auf einen zweiten Moderator",
  "mod.noProposals": "Nichts ausstehend.",
  "mod.proposedBy": (_f: Fmt, name: string) => `Vorgeschlagen von ${name}`,
  "mod.withdraw": "Zurückziehen",
  "mod.approve": "Zustimmen",
  "mod.log": "Moderationsprotokoll",
  "mod.noLog": "Noch keine Moderationsaktionen.",
  "mod.by": (_f: Fmt, name: string) => `von ${name}`,
  "mod.byTwo": (_f: Fmt, name: string, approver: string) => `von ${name}, bestätigt von ${approver}`,
  "mod.owner": "der Besitzer",
  "mod.delete": "Löschen",
  "mod.deleteTitle": "Diese Nachricht löschen?",
  "mod.chatDeleteReason": "Chatregeln",
  "ban.title": "Du bist gesperrt",
  "ban.permanent": "Du wurdest aus dem Spiel entfernt.",
  "ban.until": (_f: Fmt, left: string) => `Deine Sperre endet in ${left}.`,
  "ban.device": "Dieses Konto oder Gerät kann nicht mehr spielen.",
  "ban.reason": (_f: Fmt, reason: string) => `Grund: ${reason}`,
  "ban.automationsRun": "Deine Automatisierungen laufen weiter, solange du gesperrt bist.",
  "warning.title": "Verwarnung von einem Moderator",
  "warning.dismiss": "Verstanden",
  "player.removed": "Aus dem Spiel entfernt",
  "player.bannedFor": (_f: Fmt, left: string) => `Gesperrt, endet in ${left}`,
  "player.mutedFor": (_f: Fmt, left: string) => `Stummgeschaltet, endet in ${left}`,
  "chat.muted": (_f: Fmt, left: string) => `Du bist stummgeschaltet. Endet in ${left}.`,
  "fail.chatMuted": "Du bist stummgeschaltet und kannst nicht im Chat schreiben.",
  "fail.banned": "Du bist gesperrt.",
  "mod.reports": "Meldungen",
  "mod.noReports": "Keine offenen Meldungen.",
  "mod.reportCount": (f: Fmt, n: number) => f.plural(n, `${f.n(n)} Meldung`, `${f.n(n)} Meldungen`),
  "mod.openCard": "Karte öffnen",
  "mod.dismiss": "Verwerfen",
  "mod.dismissReason": "Geprüft, keine Massnahme",
  "report.button": "Melden",
  "report.title": (_f: Fmt, name: string) => `${name} melden`,
  "report.detail": "Nur Moderatoren sehen Meldungen. Sie ist erledigt, sobald ein Moderator gegen diesen Spieler vorgeht oder die Meldung verwirft.",
  "report.category": "Grund",
  "report.text": "Was ist passiert? (optional)",
  "report.send": "Meldung senden",
  "report.sent": "Meldung an die Moderatoren gesendet.",
  "report.failed": "Die Meldung konnte nicht gesendet werden.",
  "report.already": "Du hast diesen Spieler bereits gemeldet.",
  "report.cat.cheating": "Cheating oder Bots",
  "report.cat.chat": "Beleidigender Chat",
  "report.cat.name": "Anstössiger Name",
  "report.cat.griefing": "Griefing",
  "report.cat.other": "Anderes",
  "report.cat.automatic": "Automatisch: Ratenlimit",

  // ── Seitentitel ───────────────────────────────────────────────────────────────────
  "a11y.pageTitle": "Swarm MMO spielen",

  // ── Onboarding and HUD redesign ───────────────────────────────────────────────
  "hud.resources": "Ressourcen",
  "hud.creditsTitle": "Credits",
  "hud.probesTitle": "Sonden auf all deinen Planeten, und wie viele sie pro Minute bauen",
  "hud.planetsTitle": "Deine Planeten",
  "hud.perMinute": (_f: Fmt, rate: string) => `+${rate}/min`,
  "rim.empire": "Reich",
  "rim.social": "Sozial",
  "topbar.empire": "Reich",
  "topbar.social": "Chat und Clan",
  "panel.expandSheet": "Bereich in voller Höhe zeigen",
  "panel.collapseSheet": "Bereich verkleinern",
  "goal.aria": (_f: Fmt, goal: string, progress: string) => `Nächstes Ziel: ${goal}, ${progress}. Alle Quests zeigen`,
  "goal.ariaPlain": (_f: Fmt, goal: string) => `Nächstes Ziel: ${goal}. Alle Quests zeigen`,
  "quest.conquerPlanet.goal": "Erobere den markierten Planeten",
  "quest.expand.goal": "Erobere weitere Planeten",
  "quest.gather.goal": "Schicke Sonden zwischen zwei deiner Planeten",
  "quest.upgradePlanet.goal": "Sammle Sonden, um einen Planeten aufzuwerten",
  "quest.conquerSun.goal": "Erobere eine Sonne",
  "quest.toast.rewardNext": (_f: Fmt, reward: string, next: string) => `${reward}. Als Nächstes: ${next}`,
  "help.title": "Spielanleitung",
  "help.replayTour": "Rundgang wiederholen",
  "help.fullGuide": "Ganze Anleitung",
  "help.tab.basics": "Grundlagen",
  "help.tab.touch": "Touch",
  "help.tab.keys": "Tastatur",
  "help.basics.garrison.title": "Garnison",
  "help.basics.garrison": "Die grosse Zahl auf einem Planeten ist seine Garnison, die Sonden, die ihn verteidigen. Die kleine Zahl darunter ist seine Stufe.",
  "help.basics.take.title": "Einen Planeten erobern",
  "help.basics.take": "Schicke mehr Sonden, als seine Garnison hat. Sie kämpfen bei der Ankunft, und was übrig bleibt, wird die neue Garnison.",
  "help.basics.send.title": "Senden",
  "help.basics.send": "Ziehe von einem deiner Planeten auf ein Ziel, wähle die Anzahl Sonden am Ring und drück Senden. Auf einem Touchscreen kannst du auch deinen Planeten antippen, Senden wählen und das Ziel antippen.",
  "help.basics.produce.title": "Produktion",
  "help.basics.produce": "Jeder deiner Planeten baut pro Minute so viele Sonden, wie seine Stufe angibt. Die Leiste oben zählt alles zusammen.",
  "help.basics.upgrade.title": "Aufwerten",
  "help.basics.upgrade": "Sammle Sonden auf einem Planeten, tipp oder klick ihn an und wähle Aufwerten. Das Menü zeigt den Preis und wie lange es dauert, bis der Planet ihn zahlen kann. Eine höhere Stufe produziert schneller.",
  "help.basics.suns.title": "Sonnen",
  "help.basics.suns": "Sonden, die eine Sonne erreichen, werden zu Supersonden, der Rest geht verloren. Für eine Sonne braucht es also einen grossen Schwarm. Deine Tech-Upgrades gelten nur in der Nähe von Sonnen, die du oder dein Clan halten.",
  "help.touch.tapPlanet": "Deinen Planeten antippen: sein Menü mit Senden, Aufwerten und Wählen.",
  "help.touch.drag": "Von deinem Planeten auf einen anderen Körper ziehen: das Senderad öffnet sich.",
  "help.touch.dial": "Am Rad den Griff drehen oder auf den Ring tippen, um die Anzahl zu wählen, dann Senden drücken.",
  "help.touch.pan": "Auf leerer Fläche ziehen: Karte verschieben.",
  "help.touch.clear": "Doppeltippen auf leere Fläche: Auswahl leeren oder ein offenes Senden abbrechen.",
  "help.touch.pinch": "Zwei Finger zusammen- oder auseinanderziehen, oder die Knöpfe Rein und Raus: zoomen.",
  "help.touch.select": "Auswahl an, dann einen Rahmen ziehen: mehrere Planeten wählen und von allen senden.",
  "help.touch.back": "Auf der Karte verirrt? Öffne Reich und drück Schnellfokus, um zu deinen Planeten zurückzuspringen.",
  "tour.resources": "Deine Credits, die Sonden auf all deinen Planeten mit der Produktion pro Minute, und wie viele Planeten du hast.",
  "tour.goal": "Dein nächstes Ziel. Tipp darauf für alle Quests mit Anleitung.",
  "tour.empire": "Reich listet deine Planeten und was unterwegs ist. Wähle dort mehrere aus, um von allen zugleich zu senden.",
  "tour.help": "Hilfe erklärt die Grundlagen, jede Touch-Geste und jede Taste, ohne das Spiel zu verlassen.",
  "tour.count": (f: Fmt, i: number, n: number) => `${f.n(i)} von ${f.n(n)}`,
  "tour.skip": "Rundgang überspringen",
  "tour.next": "Weiter",
  "tour.done": "Fertig",
  "dial.ofStock": (_f: Fmt, stock: string) => `von ${stock}`,
  "dial.summaryRepeat": (_f: Fmt, v: string, unit: string) => `Schickt seinen Vorrat hierher, sobald er ${v} ${unit} erreicht.`,
  "dial.nothingArrives": "Es käme nichts an",
  "dial.arrives": (_f: Fmt, n: string, time: string) => `${n} kommen in ${time} an`,
  "dial.arrivesNow": (_f: Fmt, n: string) => `${n} kommen an`,
  "dial.takesIt": "Erobert ihn",
  "dial.levelsUp": "Wertet ihn auf",
  "dial.notEnough": "Zu wenig",
  "dial.needs": (_f: Fmt, n: string) => `Schicke mindestens ${n}`,
  "dial.repeat": "Wiederholen",
  "dial.repeatTitle": "Von diesen Planeten immer wieder hierher senden, sobald sie genug haben",
  "map.tagTarget": "Ziel",
  "map.tagYou": "Du",
  "coach.firstSend": "Das ist dein Planet. Zieh von ihm auf das Ziel, lass los und drück Senden oder Enter.",
  "coach.firstSendTouch": "Das ist dein Planet. Zieh von ihm auf das Ziel, heb den Finger und drück Senden. Oder tipp ihn an, wähl Senden und tipp das Ziel an.",
  "coach.hide": "Ausblenden",
  "toast.startOnYours": "Ein Versand beginnt auf einem deiner Planeten, dem mit Du markierten.",
  "radial.autoUpgrade": "Auto-Aufwertung",
  "radial.upgradeEta": (f: Fmt, minutes: number) => `etwa ${f.n(minutes)} Min. beim jetzigen Tempo`,
  "radial.upgradeNever": "produziert nichts",
  "logs.where": (f: Fmt, x: number, y: number) => `bei ${f.n(x)}, ${f.n(y)}`,
  "logs.show": "Zeigen",
  "select.barHint": "Zieh über deine Planeten, um sie auszuwählen",
  "select.barAdd": "Zur Auswahl hinzufügen",
  "select.barDone": "Fertig",
  "away.title": (f: Fmt, minutes: number) => `${minutes < 60 ? `${f.n(minutes)} Min.` : `${f.n(Math.floor(minutes / 60))} Std. ${f.n(minutes % 60)} Min.`} weg`,
  "away.produced": (_f: Fmt, n: string) => `Deine Planeten haben etwa ${n} Sonden gebaut`,
  "away.taken": (f: Fmt, n: number) => `Erobert: ${f.n(n)}`,
  "away.lost": (f: Fmt, n: number) => `Verloren: ${f.n(n)}`,
  "away.attacked": (f: Fmt, n: number) => `Angriffe auf dich: ${f.n(n)}, keiner hat etwas erobert`,
  "away.quiet": "Niemand hat dich angegriffen.",
  "away.nextGoal": (_f: Fmt, goal: string) => `Als Nächstes: ${goal}`,
};

/** Das Substantiv, das die Zusammenfassung der Kommandozentrale zählt. */
function subjectNoun(f: Fmt, subject: string, count: number): string {
  if (subject === "sun") return de["noun.sun"](f, count);
  if (subject === "blackhole") return de["noun.blackhole"](f, count);
  if (subject === "base") return de["noun.base"](f, count);
  return de["noun.planet"](f, count);
}
