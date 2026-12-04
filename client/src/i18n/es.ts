// La versión española del catálogo.
//
// Tipado como `Catalog`, así que el compilador señala cualquier clave que falte o sobre.
// La versión inglesa de en.ts es el esquema; aquí solo está el idioma.
//
// Español neutro: sin vocabulario regional y con "ustedes" donde haga falta, para que
// sirva igual en España y en América Latina desde un solo idioma. Los números se formatean
// con "es", que agrupa los miles con un punto (1.000); véase BCP47 en locale.ts.
//
// Como en en.ts: sin React y sin window. client/server.ts carga este fichero en Node para
// componer las notificaciones push.
import { MAX_LEVEL } from "../constants.js";
import type { Fmt } from "./format.js";
import type { Catalog } from "./types.js";

export const es: Catalog = {
  // ── Sustantivos ────────────────────────────────────────────────────────────────
  "noun.planet": (f: Fmt, n: number) => f.plural(n, "planeta", "planetas"),
  "noun.sun": (f: Fmt, n: number) => f.plural(n, "sol", "soles"),
  "noun.blackhole": (f: Fmt, n: number) => f.plural(n, "agujero negro", "agujeros negros"),
  "noun.base": (f: Fmt, n: number) => f.plural(n, "base", "bases"),
  "noun.comet": (f: Fmt, n: number) => f.plural(n, "meteorito", "meteoritos"),
  "noun.probe": (f: Fmt, n: number) => f.plural(n, "sonda", "sondas"),
  "noun.superProbe": (f: Fmt, n: number) => f.plural(n, "supersonda", "supersondas"),
  "noun.megaprobe": (f: Fmt, n: number) => f.plural(n, "megasonda", "megasondas"),
  "noun.credit": (f: Fmt, n: number) => f.plural(n, "crédito", "créditos"),
  "noun.member": (f: Fmt, n: number) => f.plural(n, "miembro", "miembros"),

  // ── Etiquetas del borde de los botones ─────────────────────────────────────────
  // Nueve caracteres como máximo y una sola palabra: la etiqueta sigue el borde inferior
  // de un botón redondo y ni se parte ni se recorta. i18n.test.ts lo comprueba en todos
  // los idiomas. Por eso "Mando" y no "Centro de mando".
  "rim.help": "Ayuda",
  "rim.focus": "Enfocar",
  "rim.ranks": "Ranking",
  "rim.clan": "Clan",
  "rim.tech": "Ciencia",
  "rim.command": "Mando",
  "rim.skins": "Skins",
  "rim.logs": "Registro",
  "rim.chat": "Chat",
  "rim.account": "Cuenta",

  // ── Descripciones de esos mismos botones ───────────────────────────────────────
  "topbar.help": "Cómo se juega",
  "topbar.focus": "Enfoque",
  "topbar.ranks": "Clasificación",
  "topbar.clan": "Clan",
  "topbar.tech": "Mejoras tecnológicas",
  "topbar.command": "Centro de mando",
  "topbar.skins": "Personalizar",
  "topbar.logs": "Registro",
  "topbar.chat": "Chat",
  "topbar.account": "Cuenta",

  // ── Títulos de paneles ─────────────────────────────────────────────────────────
  "panel.logs": "Registro",
  "panel.chat": "Chat",
  "logs.empty": "Todavía no hay eventos",
  "logs.push": "Notificaciones push",
  "logs.subscriptions": "Suscripciones",
  "logs.group.planets": "Planetas",
  "logs.group.suns": "Soles",
  "logs.group.blackHoles": "Agujeros negros",
  "logs.group.clan": "Clan",
  "logs.group.other": "Otros",

  // ── Panel de enfoque ───────────────────────────────────────────────────────────
  "panel.focus": "Enfoque",
  "focus.quickFocus": "Enfoque rápido",
  "focus.section.bodies": "Mis cuerpos",
  "focus.section.movements": "Movimientos",
  "focus.bodies.empty": "Todavía no hay cuerpos",
  "focus.movements.empty": "Todavía no hay nada en camino",
  "focus.col.eta": "Llegada",
  "focus.movement.attack": "Ataques",
  "focus.movement.move": "Movimiento",
  "focus.movement.support": "Refuerzo",
  "focus.movement.incomingSupport": "Refuerzo entrante",
  "focus.movement.incomingAttack": "Ataques entrantes",
  "focus.tab.comet": "Meteoritos",

  // ── Centro de mando ────────────────────────────────────────────────────────────
  "cc.subject.planet": "Planetas",
  "cc.subject.sun": "Soles",
  "cc.subject.blackhole": "Agujeros negros",
  "cc.subject.base": "Bases",

  "cc.filter.probes_gt.planet": "sondas >",
  "cc.filter.probes_gt.sun": "supersondas >",
  "cc.filter.probes_gt.blackhole": "megasondas >",
  "cc.filter.probes_gt.base": "supersondas >",
  "cc.filter.probes_gt.operand0": "más de",
  "cc.filter.probes_lt.planet": "sondas <",
  "cc.filter.probes_lt.sun": "supersondas <",
  "cc.filter.probes_lt.blackhole": "megasondas <",
  "cc.filter.probes_lt.base": "supersondas <",
  "cc.filter.probes_lt.operand0": "menos de",
  "cc.filter.in_galaxy": "en la galaxia",
  "cc.filter.in_galaxy.operand0": "galaxia",
  "cc.filter.within_radius": "a cierta distancia de un punto",
  "cc.filter.within_radius.operand0": "centro x",
  "cc.filter.within_radius.operand1": "centro y",
  "cc.filter.within_radius.operand2": "distancia",
  "cc.filter.within_radius.unit2": "unidades de rejilla",
  "cc.filter.level_gt": "nivel >",
  "cc.filter.level_gt.operand0": "por encima de",
  "cc.filter.level_lt": "nivel <",
  "cc.filter.level_lt.operand0": "por debajo de",
  "cc.filter.level_eq": "nivel =",
  "cc.filter.level_eq.operand0": "exactamente",
  "cc.filter.max_level": (_f: Fmt) => `en el nivel máximo (${MAX_LEVEL})`,
  "cc.filter.not_max_level": "por debajo del nivel máximo",
  "cc.filter.can_upgrade": "puede pagar su mejora",
  "cc.filter.has_upgrade_auto": "tiene automejora",
  "cc.filter.no_upgrade_auto": "no tiene automejora",
  "cc.filter.has_attack_auto.planet": "tiene automatización de sondas",
  "cc.filter.has_attack_auto.sun": "tiene automatización de supersondas",
  "cc.filter.no_attack_auto.planet": "no tiene automatización de sondas",
  "cc.filter.no_attack_auto.sun": "no tiene automatización de supersondas",
  "cc.filter.auto_targets_same_tier.planet": "la automatización apunta a un planeta",
  "cc.filter.auto_targets_same_tier.sun": "la automatización apunta a un sol",
  "cc.filter.auto_targets_upper_tier.planet": "la automatización apunta a un sol",
  "cc.filter.auto_targets_upper_tier.sun": "la automatización apunta al agujero negro",
  "cc.filter.auto_threshold_gt": "umbral de automatización >",
  "cc.filter.auto_threshold_gt.operand0": "por encima de",
  "cc.filter.auto_threshold_lt": "umbral de automatización <",
  "cc.filter.auto_threshold_lt.operand0": "por debajo de",
  "cc.filter.no_automation": "inactivo (sin ninguna automatización)",
  "cc.filter.near_friendly_sun": "dentro del radio de un sol o una base aliada",
  "cc.filter.not_near_friendly_sun": "fuera del radio de un sol o una base aliada",
  "cc.filter.under_attack": "bajo ataque",
  "cc.filter.planets_in_radius_gt": "tus planetas en el radio >",
  "cc.filter.planets_in_radius_gt.operand0": "más de",
  "cc.filter.owner_mine": "tuyos",
  "cc.filter.owner_neutral": "sin dueño",
  "cc.filter.owner_hostile": "en manos ajenas",
  "cc.filter.collapse_ready": "listo para colapsar",
  "cc.filter.sun_control_gte": "tu control de soles ≥",
  "cc.filter.sun_control_gte.operand0": "al menos",
  "cc.filter.sun_control_gte.unit0": "%",

  "cc.action.set_upgrade_auto": "Activar automejora",
  "cc.action.clear_upgrade_auto": "Quitar automejora",
  "cc.action.upgrade_once": "Subir un nivel",
  "cc.action.upgrade_max": "Subir hasta donde alcance",
  "cc.action.upgrade_base_once": "Subir un nivel",
  "cc.action.upgrade_base_max": "Subir hasta donde alcance",
  "cc.action.clear_attack_auto": "Quitar automatización de sondas",
  "cc.action.relay_nearest_sun": "Automatizar hacia el sol aliado más cercano",
  "cc.action.relay_nearest_sun.operand": "umbral",
  "cc.action.relay_picked_target": "Automatizar hacia el objetivo elegido",
  "cc.action.relay_picked_target.operand": "umbral",
  "cc.action.send_nearest_sun": "Enviar sondas al sol aliado más cercano",
  "cc.action.send_nearest_sun.operand": "porcentaje",
  "cc.action.send_nearest_sun.unit": "%",
  "cc.action.send_picked_target": "Enviar sondas al objetivo elegido",
  "cc.action.send_picked_target.operand": "porcentaje",
  "cc.action.send_picked_target.unit": "%",
  "cc.action.send_nearest_neutral_planet": "Enviar sondas al planeta sin dueño más cercano",
  "cc.action.send_nearest_neutral_planet.operand": "porcentaje",
  "cc.action.send_nearest_neutral_planet.unit": "%",
  "cc.action.send_nearest_neutral_sun": "Enviar sondas al sol sin dueño más cercano",
  "cc.action.send_nearest_neutral_sun.operand": "porcentaje",
  "cc.action.send_nearest_neutral_sun.unit": "%",
  "cc.action.send_nearest_player_planet": "Enviar sondas al planeta más cercano del jugador elegido",
  "cc.action.send_nearest_player_planet.operand": "porcentaje",
  "cc.action.send_nearest_player_planet.unit": "%",
  "cc.action.relay_black_hole": "Automatizar hacia el agujero negro de la galaxia",
  "cc.action.relay_black_hole.operand": "umbral",
  "cc.action.relay_picked_sun": "Automatizar hacia el sol elegido",
  "cc.action.relay_picked_sun.operand": "umbral",
  "cc.action.clear_relay": "Quitar automatización de supersondas",
  "cc.action.send_black_hole": "Enviar supersondas al agujero negro de la galaxia",
  "cc.action.send_black_hole.operand": "porcentaje",
  "cc.action.send_black_hole.unit": "%",
  "cc.action.send_picked_sun": "Enviar supersondas al sol elegido",
  "cc.action.send_picked_sun.operand": "porcentaje",
  "cc.action.send_picked_sun.unit": "%",
  "cc.action.send_nearest_neutral_sun_from_sun": "Enviar supersondas al sol sin dueño más cercano",
  "cc.action.send_nearest_neutral_sun_from_sun.operand": "porcentaje",
  "cc.action.send_nearest_neutral_sun_from_sun.unit": "%",
  "cc.action.select_on_map": "Seleccionar en el mapa",
  "cc.targetPlayer.label": "jugador objetivo",
  "cc.targetPlayer.placeholder": "elige un jugador",

  "cc.error.tooManyFilters": (f: Fmt, max: string) => `Como máximo ${f.n(+max)} filtros.`,
  "cc.error.unknownFilter": "Filtro desconocido.",
  "cc.error.filterWrongSubject": "Un filtro no se aplica a esta selección.",
  "cc.error.filterMissingValue": "A un filtro le falta un valor.",
  "cc.error.filterNeedsNumber": (_f: Fmt, label: string) => `${label} necesita un número.`,
  "cc.error.operandRange": (f: Fmt, label: string, min: string, max: string) =>
    `${label} debe estar entre ${f.n(+min)} y ${f.n(+max)}.`,
  "cc.error.duplicateFilter": "Ese filtro ya está en la lista.",
  "cc.error.contradictoryFilters": "Esos dos filtros se contradicen.",
  "cc.error.requiresFilter": (_f: Fmt, label: string) => `Añade antes "${label}".`,
  "cc.error.emptyRange": "Ningún cuerpo puede caer en ese rango.",
  "cc.error.unknownAction": "Acción desconocida.",
  "cc.error.actionWrongSubject": "Esa acción no se aplica a esta selección.",
  "cc.error.pickSun": "Elige un sol en el mapa.",
  "cc.error.pickPlayer": "Elige un jugador.",
  "cc.error.pickTarget": "Elige un objetivo en el mapa.",

  "cc.section.filter": "Filtro",
  "cc.section.action": "Acción",
  "cc.selectOnMap": "Cuerpos",
  "cc.viewCentre": "Centro de la vista",
  "cc.readout.point": (f: Fmt, x: string, y: string) => `centrado en ${f.n(+x)}, ${f.n(+y)}`,
  "cc.readout.galaxy": (f: Fmt, id: string) => `galaxia n.º ${f.n(+id)}`,
  "cc.galaxyInView": "Galaxia a la vista",
  "cc.checkingWithServer": "Consultando al servidor…",
  "cc.pickOneBody": "Elige antes exactamente un planeta o un sol en el mapa.",
  "cc.verifyToRent": "Verifica tu correo para alquilar el Centro de mando.",
  "cc.chooseFilter": "Elegir un filtro",
  "cc.removeFilter": (_f: Fmt, label: string) => `Quitar ${label}`,
  "cc.noFilters": (_f: Fmt, subject: string) => `Sin filtros: todos tus ${subject}.`,
  "cc.selectedOnMap": (f: Fmt, n: string, subject: string) =>
    `${f.n(+n)} ${subject} seleccionados en el mapa.`,
  "cc.running": (f: Fmt, action: string, n: string, subject: string) =>
    `Ejecutando "${action}" en ${f.n(+n)} ${subject}.`,
  "cc.confirmDetail": (f: Fmt, action: string, changed: string, matched: string, subject: string) =>
    `${action}: cambiarán ${f.n(+changed)} de tus ${f.n(+matched)} ${subject} coincidentes.`,

  // CPU: la reserva que gasta un comando, y por qué Aplicar está desactivado.
  "cc.cpu.label": "CPU",
  "cc.cpu.pool": (f: Fmt, cpu: number, max: number) => `${f.n(cpu)} / ${f.n(max)}`,
  "cc.cpu.rate": (f: Fmt, perMin: number) => `+${f.n(perMin)}/min`,
  "cc.cpu.cost": (f: Fmt, each: number, n: number, noun: string, total: number) =>
    `${f.n(each)} CPU cada uno · ${f.n(n)} ${noun} · ${f.n(total)} CPU`,
  "cc.cpu.short": (f: Fmt, needed: number, have: number) =>
    `CPU insuficiente: hacen falta ${f.n(needed)}, tienes ${f.n(have)}.`,
  "cc.cpu.ready": (f: Fmt, minutes: number) =>
    `Listo en ${f.n(minutes)} ${f.plural(minutes, "minuto", "minutos")}.`,
  "cc.cpu.narrow": "Una reserva completa no alcanza; acota el filtro o permite la ejecución parcial.",
  "cc.cpu.partial": (f: Fmt, fit: number, total: number, noun: string, needed: number, have: number) =>
    `Se aplica a ${f.n(fit)} de ${f.n(total)} ${noun}: hacen falta ${f.n(needed)} CPU, tienes ${f.n(have)}.`,
  "cc.allowPartial": "Permitir ejecución parcial",
  "cc.rentToApply": "Alquila el Centro de mando para aplicar un comando.",
  "cc.boost.active": (f: Fmt, mult: number, ms: number) => `Regeneración x${f.n(mult)}, quedan ${f.duration(ms)}`,
  "cc.boost.buy": (f: Fmt, mult: number, hours: number, credits: number) =>
    `Regeneración x${f.n(mult)} durante ${f.n(hours)} h · ${f.n(credits)} créditos`,
  "cc.boost.extend": (f: Fmt, hours: number, credits: number) => `Ampliar ${f.n(hours)} h · ${f.n(credits)} créditos`,
  "cc.boost.buyDetail": (f: Fmt, mult: number, hours: number, credits: number) =>
    `${f.n(credits)} créditos por ${f.n(hours)} horas de regeneración de CPU a x${f.n(mult)}. El tamaño de la reserva no cambia.`,
  "cc.boost.extendDetail": (f: Fmt, hours: number, credits: number) =>
    `${f.n(credits)} créditos añaden ${f.n(hours)} horas al impulso activo.`,

  // Consultas guardadas.
  "cc.preset.section": "Preajustes",
  "cc.preset.name": "Nombre del preajuste",
  "cc.preset.save": "Guardar",
  "cc.preset.saved": (_f: Fmt, name: string) => `Guardado como «${name}».`,
  "cc.preset.saveFailed": (_f: Fmt, name: string) => `No se pudo guardar «${name}».`,
  "cc.preset.delete": (_f: Fmt, name: string) => `Eliminar ${name}`,
  "cc.preset.full": (f: Fmt, max: number) =>
    `${f.n(max)} preajustes guardados. Elimina uno, o guarda sobre un nombre que ya tengas.`,
  "cc.preset.every": (f: Fmt, minutes: number) => `Cada ${f.n(minutes)} min`,
  "cc.preset.nextRun": (f: Fmt, ms: number) => `siguiente en ${f.duration(ms)}`,
  "cc.preset.minutesUnit": "min",
  "cc.preset.schedule": "Programar",
  "cc.preset.scheduleFor": (_f: Fmt, name: string) => `Programar ${name}`,
  "cc.preset.scheduleMinutes": (_f: Fmt, name: string) => `Minutos entre ejecuciones de ${name}`,
  "cc.preset.stop": "Detener",
  "cc.preset.stopFor": (_f: Fmt, name: string) => `Detener la programación de ${name}`,
  "cc.preset.scheduleFailed": (_f: Fmt, name: string) => `No se pudo programar «${name}».`,
  "cc.preset.status.ran": (f: Fmt, changed: number, at: number) =>
    `Última ejecución ${f.ago(at)}: ${f.n(changed)} cambiados.`,
  "cc.preset.status.partial": (f: Fmt, changed: number, at: number) =>
    `Última ejecución ${f.ago(at)}: ${f.n(changed)} cambiados, detenida al agotarse la CPU. La siguiente sigue desde ahí.`,
  "cc.preset.partialMarker": "parcial",
  "cc.preset.status.noCpu": (f: Fmt, at: number) => `Última ejecución ${f.ago(at)}: omitida, CPU insuficiente.`,
  "cc.preset.status.rentLapsed": (f: Fmt, at: number) =>
    `Última ejecución ${f.ago(at)}: omitida, la suscripción ha vencido. Se reanuda al renovarla.`,
  "cc.preset.status.busy": (f: Fmt, at: number) =>
    `Última ejecución ${f.ago(at)}: omitida, la anterior aún estaba en curso.`,
  "cc.preset.status.invalid": (f: Fmt, at: number) =>
    `Programación detenida ${f.ago(at)}: esta consulta ya no puede ejecutarse.`,

  // La lista de coincidencias y lo que se lee junto al objetivo elegido en el mapa.
  "cc.matchesCount": (f: Fmt, total: number) => `Coincidencias (${f.n(total)})`,
  "cc.col.id": "ID",
  "cc.col.level": "Nivel",
  "cc.col.probes": "Guarnición",
  "cc.sortBy": (_f: Fmt, column: string) => `Ordenar por ${column}`,
  "cc.noTarget": "sin objetivo",
  "cc.targetPlanet": (f: Fmt, id: number) => `planeta n.º ${f.n(id)}`,
  "cc.targetSun": (f: Fmt, id: number) => `sol n.º ${f.n(id)}`,

  // ── Paneles ────────────────────────────────────────────────────────────────────
  "panel.leaderboard": "Clasificación",
  "panel.player": "Jugador",
  "panel.tech": "Mejoras tecnológicas",
  "ranks.tabPlayers": "Jugadores",
  "ranks.tabClans": "Clanes",
  "ranks.player": "Jugador",
  "ranks.clan": "Clan",
  "ranks.energy": "Energía",
  "ranks.members": "Miembros",
  "ranks.noPlayers": "Todavía no hay jugadores",
  "ranks.noClans": "Todavía no hay clanes",
  "player.guest": "Invitado",

  "chat.joinClanToUse": "Únete a un clan para usar el chat del clan",
  "chat.empty": "Todavía no hay mensajes",
  "chat.placeholderClan": "Mensaje para tu clan…",
  "chat.placeholderGlobal": "Escribe un mensaje…",
  "chat.tabGlobal": "Global",
  "chat.tabClan": "Clan",
  "chat.send": "Enviar",
  "chat.translateToggle": "Traducir mensajes",
  "chat.translatedFrom": (_f: Fmt, language: string) => `Traducido del ${language}`,
  "chat.showOriginal": "Ver original",
  "chat.showTranslation": "Ver traducción",
  "chat.translateNeedsDownload": (_f: Fmt, languages: string) => `Para traducir del ${languages}, tu navegador necesita una descarga única.`,
  "chat.translateNeedsDetector": "Para traducir, tu navegador necesita una descarga única.",
  "chat.translateDownload": "Descargar",
  "chat.translateDownloading": (_f: Fmt, percent: number) => `Descargando modelo de traducción: ${percent} %`,
  // ── Patch notes ─────────────────────────────────────────────────────────────
  "patchNotes.heading": "Notas del parche",
  "patchNotes.readAll": "Ver todas las notas del parche",

  "tips.heading": "Consejo",
  "tips.next": "Otro consejo",
  "tips.dontShow": "No volver a mostrar",
  "tips.sendModifiers.title": "Enviar sin el anillo",
  "tips.sendModifiers.body":
    "Mantén un dígito mientras arrastras para saltarte el anillo: del 1 al 9 envían del 10% al 90% de la guarnición, y 0 lo envía todo. Mantén C para enviar justo lo necesario para tomar el objetivo.",
  "tips.automation.title": "Órdenes permanentes",
  "tips.automation.body":
    "Mantén ESPACIO mientras arrastras para fijar una automatización en lugar de lanzar una vez. El origen atacará ese objetivo por su cuenta cada vez que supere el umbral.",
  "tips.boxSelect.title": "Seleccionar varios planetas",
  "tips.boxSelect.body":
    "B activa la selección por marco, y un marco trazado en ese modo reemplaza tu selección salvo que mantengas Mayús. Ctrl o Cmd y arrastrar traza uno sin activar el modo, y siempre añade.",
  "tips.pan.title": "Mover la cámara",
  "tips.pan.body":
    "WASD o las flechas desplazan la vista. La rueda hace zoom, igual que + y -. Durante un arrastre de lanzamiento, el borde de la pantalla también desplaza la vista.",
  "tips.touch.title": "Controles táctiles",
  "tips.touch.body": "Toca un cuerpo para abrir su menú, y mantén el dedo encima para su menú o la tarjeta de su propietario aunque haya algo seleccionado. Arrastra de tu planeta o sol a un objetivo y pulsa Enviar en el dial; arrastrar fuera del anillo deshace el ajuste. Con una selección, tocar tus cuerpos los añade o los quita. Marco y Marco+ trazan una selección; con dos dedos haces zoom.",
  "tips.install.title": "Instalar como aplicación",
  "tips.install.body":
    "Añade SWARM a tu pantalla de inicio. Se abre a pantalla completa, sin la interfaz del navegador.",
  "tips.invite.title": "Invita a amigos y gana créditos",
  "tips.invite.body": (f: Fmt, reward: number, energy: number) =>
    `El panel Personalizar guarda tu enlace de invitación. Ganas ${f.n(reward)} créditos cuando alguien que lo sigue alcanza ${f.n(energy)} de energía total, y no hay límite de invitaciones pagadas.`,
  "tips.borderToll.title": "Elige tus cruces de frontera",
  "tips.borderToll.body": (f: Fmt, graceDays: number, decayPerDay: number, openDays: number) =>
    `Una galaxia que protege a jugadores nuevos es inalcanzable durante sus primeros ${f.n(graceDays)} días. Después el peaje baja ${f.n(decayPerDay)}% al día, hasta llegar a 0 en el día ${f.n(openDays)}. Siempre hay una galaxia sin frontera alguna.`,
  "tips.instability.title": "Las galaxias no duran para siempre",
  "tips.instability.body": (f: Fmt, instabilityDays: number, startRate: number) =>
    `El agujero negro de una galaxia se vuelve inestable a los ${f.n(instabilityDays)} días de creada y empieza a consumir su propia guarnición, ${f.n(startRate)} megasonda el primer día y el doble cada día siguiente. Si llega a 0 la galaxia colapsa y no paga a nadie.`,
  "tips.collapse.title": "Colapsar una galaxia",
  "tips.collapse.body": (f: Fmt, megaprobes: number) =>
    `Colapsar un agujero negro exige ${f.n(megaprobes)} megasondas de guarnición y que todos los soles de la galaxia estén en tus manos o en las de un aliado de clan. Añade para siempre 1 de energía por minuto a cada sol que tengas, donde sea, y cada compañero de clan con un sol en la galaxia también lo recibe.`,

  "quest.heading": "Misiones",
  "quest.show": "Mostrar misiones",
  "quest.hide": "Ocultar misiones",
  "quest.conquerPlanet.title": "Conquista un planeta",
  "quest.conquerPlanet.body":
    "Arrastra desde tu planeta hasta un planeta objetivo y suelta. Aparece un anillo: arrástralo para elegir cuántas sondas enviar y suelta para lanzarlas. (Atajo: mantén pulsado 0 mientras arrastras para enviarlo todo.)",
  "quest.conquerPlanet.bodyTouch":
    "Arrastra desde tu planeta hasta un planeta objetivo y levanta el dedo. Aparece un anillo: gíralo para elegir cuántas sondas enviar y pulsa Enviar. O toca tu planeta, elige Enviar y toca el objetivo.",
  "quest.expand.title": "Expándete",
  "quest.expand.body": (f: Fmt, count: number) =>
    `Conquista más planetas neutrales hasta tener ${f.n(count)}. El número de un planeta es su guarnición, y cualquier enjambre mayor lo conquista.`,
  "quest.gather.title": "Reúne sondas",
  "quest.gather.body":
    "Arrastra desde uno de tus planetas hasta otro tuyo y las sondas se suman a su guarnición. Todos tus planetas producen sondas, así que reunirlas en uno es la forma rápida de pagar una mejora.",
  "quest.gather.bodyTouch":
    "Arrastra desde uno de tus planetas hasta otro tuyo y pulsa Enviar, o toca un planeta, elige Enviar y toca el otro. Las sondas se suman a su guarnición, la forma rápida de pagar una mejora.",
  "quest.upgradePlanet.title": "Mejora un planeta",
  "quest.upgradePlanet.body": (f: Fmt, cost: number) =>
    `Reúne ${f.n(cost)} sondas en un planeta, haz clic o toca sobre él y elige Mejorar en su menú. Un planeta que puede pagar una mejora parpadea. Los niveles altos producen más rápido.`,
  "quest.conquerSun.title": "Conquista un sol",
  "quest.conquerSun.body": (f: Fmt, cost: number) =>
    `Arrastra desde uno de tus planetas hasta un sol. Al llegar, cada ${f.n(cost)} sondas se convierten en 1 supersonda y el resto se pierde. El número de un sol es cuántas supersondas lo defienden, y necesitas más que eso.`,
  "quest.skip": "Saltar tutorial",
  "quest.skipTitle": "¿Saltar el tutorial?",
  "quest.skipDetail": (_f: Fmt, amount: string) =>
    `Todas las misiones se marcan como completadas y sus recompensas restantes, ${amount}, no se pagan. Clan, Ciencia, Mando y Skins aparecen de inmediato.`,
  "quest.skipConfirm": "Saltar tutorial",
  "quest.toast.complete": (_f: Fmt, title: string, reward: string) =>
    `Misión completada: ${title}. +${reward}`,
  "quest.toast.unlocked": (_f: Fmt, names: string) =>
    `Nuevo en la barra superior: ${names}.`,

  "tech.velocity": "Velocidad",
  "tech.construction": "Construcción",
  "tech.defense": "Defensa",
  "tech.toughness": "Resistencia",
  "tech.conversion": "Conversión",
  "tech.assault": "Asalto",
  "tech.salvage": "Rescate",
  "tech.navigation": "Navegación",
  "tech.terraforming": "Terraformación",
  "tech.velocity.desc": (_f: Fmt, x: string) => `${x}× de velocidad de enjambre`,
  "tech.construction.desc": (_f: Fmt, x: string) => `${x}× de producción`,
  "tech.defense.desc": (_f: Fmt, x: string) => `${x}× de defensa cerca de soles o bases`,
  "tech.toughness.desc": (_f: Fmt, pct: string) => `recuperas el ${pct}% de las pérdidas`,
  "tech.conversion.desc": (_f: Fmt, pct: string) => `supersondas un ${pct}% más baratas`,
  "tech.assault.desc": (_f: Fmt, x: string) => `${x}× de ataque cerca de soles o bases`,
  "tech.salvage.desc": (_f: Fmt, pct: string) => `recupera el ${pct}% de las pérdidas al atacar`,
  "tech.navigation.desc": (_f: Fmt, pct: string) => `${pct}% menos pérdidas entre galaxias`,
  "tech.terraforming.desc": (_f: Fmt, pct: string) => `niveles de planeta un ${pct}% más baratos`,
  "tech.branch.economy": "Economía",
  "tech.branch.offense": "Ataque",
  "tech.branch.defense": "Defensa",
  "tech.branch.logistics": "Logística",
  "tech.requires": (_f: Fmt, name: string, level: number) => `Necesita ${name} Nv ${level}`,
  "tech.resetAll": "Reiniciar todas las mejoras",
  "tech.max": "MAX",
  "tech.energyBlurb":
    "La energía sale de los soles. Las mejoras solo se aplican dentro del radio de un sol o una base tuya o de un aliado del clan.",
  "tech.energyLine": (f: Fmt, energy: number) => `Energía: ${f.n(energy)}`,
  "tech.collapseBonus": (f: Fmt, count: number, rate: number) =>
    `${f.n(count)} ${f.plural(count, "colapso", "colapsos")}, cada sol da ahora ${f.n(rate)} en vez de 1`,
  "tech.level": (f: Fmt, level: number) => `Nv ${f.n(level)}`,
  "tech.energyProgress": (f: Fmt, have: number, cost: number) => `${f.n(have)} / ${f.n(cost)} energía`,
  "tech.costEnergy": (f: Fmt, cost: number) => `${f.n(cost)} energía`,
  "tech.refundsEnergy": (f: Fmt, amount: number) => `Reembolsa ${f.n(amount)} energía`,
  "tech.resetFor": (f: Fmt, cost: number) => `Reiniciar todas las mejoras · ${f.n(cost)} créditos`,
  "tech.resetConfirmDetail": (f: Fmt, cost: number, refund: number) =>
    `Gastar ${f.n(cost)} créditos para reiniciar cada mejora al nivel 0 y reembolsar ${f.n(refund)} energía.`,

  "common.confirm": "Confirmar",
  "common.ok": "OK",
  "common.saving": "Guardando…",
  "common.cancel": "Cancelar",
  "common.close": "Cerrar",
  "install.label": "Install",
  "install.title": "Instalar la aplicación",
  "install.cta": "Instalar SWARM",

  // ── Indicación de instalación (móvil, ventana emergente al cargar) ──────────────────
  "installPrompt.title": "Instalar SWARM",
  "installPrompt.body":
    "Añade SWARM a tu pantalla de inicio. Se abre a pantalla completa, sin la barra de direcciones del navegador.",
  "installPrompt.install": "Instalar",

  "install.iosHelp":
    "Pulsa el botón Compartir en la barra del navegador y luego Añadir a pantalla de inicio.",

  // Estado de la conexión, mostrado en el juego mientras el socket está caído. No en la
  // pantalla de inicio, que tiene su propia línea de estado directamente sobre ConnectPhase.
  "conn.reconnecting":
    "Reconectando. Lo que ves es de antes de perder la conexión, y nada de lo que hagas se está enviando.",
  "conn.offline":
    "Sin conexión. Lo que ves es de antes de que se perdiera, y nada de lo que hagas se está enviando.",
  // ── Clan ───────────────────────────────────────────────────────────────────────
  "panel.clan": "Clan",
  "clan.notInAClan": "No estás en ningún clan.",
  "clan.energyNote":
    "La energía, la tecnología y el prestigio nunca se comparten y siguen en tu propia cuenta. En cuanto te unes, tus mejoras también se aplican dentro del radio del sol o la base de un aliado del clan.",
  "clan.verifyToJoin": "Verifica tu correo electrónico para fundar o unirte a un clan.",
  "clan.namePlaceholder": "Nombre del clan",
  "clan.usernamePlaceholder": "Nombre de usuario",
  "clan.unknownClan": "Clan desconocido",
  "clan.unknownPlayer": "Desconocido",
  "clan.roleOwner": "Propietario",
  "clan.roleLeader": "Líder",
  "clan.promote": "Ascender",
  "clan.demote": "Degradar",
  "clan.promoteToLeader": "Ascender a líder",
  "clan.demoteToMember": "Degradar a miembro",
  "clan.error.emptyName": "El nombre no puede estar vacío",
  "clan.error.playerNotFound": "Jugador no encontrado",
  "clan.error.playerNotVerified": "Ese jugador no ha verificado su correo electrónico",
  "clan.create": "Crear clan",
  "clan.disband": "Disolver clan",
  "clan.leave": "Salir del clan",
  "clan.kick": "Expulsar",
  "clan.invite": "Invitar",
  "clan.join": "Unirse",
  "clan.decline": "Rechazar",
  "clan.pendingInvites": "Invitaciones pendientes",
  "clan.invitePlayer": "Invitar a un jugador",
  "clan.badgeOwner": "PROPIETARIO",
  "clan.badgeLeader": "LÍDER",
  "clan.members": "Miembros",

  "player.focusOnMap": "Ver en el mapa",
  "player.clanMember": "Miembro del clan",
  "player.kickFromClan": "Expulsar del clan",
  "player.inviteToClan": "Invitar al clan",
  "player.cancelInvite": "Cancelar la invitación",
  "player.planetsCount": (f: Fmt, n: number) => `Planetas: ${f.n(n)}`,
  "player.galaxiesCollapsed": (f: Fmt, n: number) => `Galaxias colapsadas: ${f.n(n)}`,
  "player.energyPerSunPerMin": (f: Fmt, rate: number) => `${f.n(rate)} energía/sol/min`,
  "player.invitedYouToJoin": (_f: Fmt, clanName: string | null) =>
    `Invitado a unirte a ${clanName ?? "su clan"}`,

  // ── Cuenta ─────────────────────────────────────────────────────────────────────
  "panel.account": "Cuenta",
  "user.guest": "Invitado",
  "user.usernamePlaceholder": "nombre de usuario",
  "user.editUsername": "Cambiar el nombre de usuario",
  "user.verified": "Verificada",
  "user.linkEmail": "Vincular correo",
  "user.changeEmail": "Cambiar el correo",
  "user.error.usernameLength": (f: Fmt, max: number) => `El nombre debe tener entre 1 y ${f.n(max)} caracteres`,
  "user.error.usernameTaken": "Ese nombre ya está en uso",
  "user.error.usernameFailed": "No se pudo guardar el nombre. Inténtalo de nuevo.",
  "user.guestWarning":
    "Las cuentas de invitado no son permanentes. Puedes perder el acceso al cabo de un tiempo. Vincula un correo para conservar tu cuenta.",
  "user.mailOnNewGalaxy": "Recibir un correo cuando aparezca una galaxia nueva",
  "user.showTips": "Mostrar un consejo al cargar el juego",
  "user.colourVision": "Visión del color",
  "user.colourVision.default": "Predeterminado",
  "user.colourVision.protanDeutan": "Protanopía / Deuteranopía (rojo-verde)",
  "user.colourVision.tritan": "Tritanopía (azul-amarillo)",
  "user.colourVision.highContrast": "Alto contraste",
  "user.logOut": "Cerrar sesión",
  "user.logOutGuestWarning":
    "Al cerrar la sesión abandonas esta cuenta de invitado. Sin un correo no hay forma de volver a ella, y para jugar otra vez en este dispositivo hace falta una cuenta.",
  "user.restart": "Empezar de nuevo",
  "user.confirmRestart": "Confirmar",
  "user.restartWarning": "Esto te elimina y te hace empezar de nuevo en un planeta nuevo.",
  "user.restarting": "Reiniciando…",
  "user.restartFailed": "El reinicio ha fallado. Inténtalo de nuevo.",
  "outOfPlanets.title": "Sin planetas",
  "outOfPlanets.detail":
    "No tienes planetas, soles, agujeros negros, bases ni meteoritos. Reiniciar te coloca en un sistema natal nuevo y conserva tu nombre de usuario, color, créditos, tecnología y prestigio.",

  // ── Verificación por correo ────────────────────────────────────────────────────
  "verify.sending": "Enviando…",
  "verify.sendCode": "Enviar código",
  "verify.codeSentTo": (_f: Fmt, email: string) =>
    `Código enviado a ${email}. Escribe el código de 6 cifras.`,
  "verify.codePlaceholder": "000000",
  "verify.verifying": "Comprobando…",
  "verify.verify": "Verificar",
  "verify.error.sendFailed": "No se ha podido enviar el correo",
  "verify.error.failed": "La verificación ha fallado",
  "verify.error.badEmail": "Escribe un correo válido",
  "verify.error.badCode": "Escribe el código de 6 cifras",
  "verify.enterEmail": "Escribe tu correo para entrar",
  "verify.title": "Entrar o crear una cuenta",
  "verify.recoverHint": "El mismo correo te devuelve a tu cuenta en cualquier dispositivo.",
  "verify.reEnterEmail": "Usar otro correo",
  "verify.emailPlaceholder": "correo@ejemplo.com",
  "verify.newEmailPlaceholder": "nuevo-correo@ejemplo.com",
  "api.verify.invalidEmail": "Correo no válido",
  "api.verify.authRequired": "Hace falta un token de sesión",
  "api.verify.sendFailed": "No se ha podido enviar el correo de verificación",
  "api.verify.invalidCode": "Código no válido",
  "api.verify.noPending": "No hay ninguna verificación pendiente. Pide un código nuevo.",
  "api.verify.expired": "El código ha caducado. Pide uno nuevo.",
  "api.verify.tooManyAttempts": "Demasiados intentos. Pide un código nuevo.",
  "api.verify.unavailable": "Servicio no disponible. Inténtalo más tarde.",
  "api.verify.failed": "La verificación ha fallado",
  "api.verify.emailTaken": "Ese correo ya pertenece a otra cuenta.",

  // ── Correo transaccional ───────────────────────────────────────────────────────
  "email.newGalaxy.subject": "SWARM - ¡Ha aparecido una galaxia nueva!",
  "email.newGalaxy.lead": "Acaba de aparecer una <strong>galaxia nueva</strong>.",
  "email.newGalaxy.body": "Reclama tu parte antes de que se llene.",
  "email.newGalaxy.cta": "¡Vuelve y reclama tu territorio!",
  "email.unsubscribe": "Darse de baja de las notificaciones",
  "email.verify.subject": "Tu código de verificación de SWARM",
  "email.verify.lead": "Introduce este código para verificar tu correo:",
  "email.verify.expires": (f: Fmt, minutes: number) => `Este código caduca en ${minutes} ${f.plural(minutes, "minuto", "minutos")}.`,

  // ── Skins y tienda ─────────────────────────────────────────────────────────────
  "panel.cosmetics": "Personalizar",
  "skins.commandCenter": "Centro de mando",
  "skins.rent": "Alquilar",
  "skins.renew": "Renovar",
  "skins.colour": "Color",
  "skins.colourHue": "Tono",
  "skins.applyColour": "Aplicar el color",
  "skins.skins": "Skins",
  "skins.particleEffects": "Efectos de partículas",
  "skins.emotes": "Gestos",
  "skins.emoteFree": "Gratis",
  "skins.emoteOwned": "Comprado",
  "skins.emotesNote": (f: Fmt, minutes: number) => `Elige Gesto en el dial de cualquier cuerpo tuyo. Todos lo ven durante ${f.n(minutes)} minutos.`,
  "skins.equip": "Equipar",
  "skins.equipped": "Equipada",
  "skins.copy": "Copiar",
  "skins.copied": "Copiado",
  "skins.noInvites": "Todavía no hay invitaciones.",
  "skins.generatingLink": "Generando tu enlace…",
  "skins.verifyToSpend":
    "Verifica tu correo para gastar créditos y comprar más. Los créditos que ganas con meteoritos y misiones se conservan.",
  "skins.inviteFriends": "Invita a tus amigos",
  "skins.referralLine": (f: Fmt, reward: number, energy: number) =>
    `${f.n(reward)} créditos cuando alguien que siga tu enlace alcance ${f.n(energy)} de energía total.`,
  "skins.buyFor": (f: Fmt, price: number) => `Comprar · ${f.n(price)}`,
  "skins.buyNamed": (_f: Fmt, name: string) => `Comprar ${name}`,
  "skins.spendDetail": (f: Fmt, price: number, before: number, after: number) =>
    `Gastar ${f.n(price)} créditos — saldo ${f.n(before)} → ${f.n(after)}.`,
  "skins.creditsBalance": (f: Fmt, credits: number) => `Créditos: ${f.n(credits)}`,
  "skins.packBonus": (f: Fmt, n: number) => `+${f.n(n)} de bonificación`,
  "skins.bonusEndsIn": (_f: Fmt, name: string, left: string) => `${name} termina en ${left}`,
  "skins.bestValue": "Mejor valor",
  "sale.body": "Cada paquete da créditos extra hasta que se acabe el tiempo.",
  "sale.name.irregular": "Créditos extra",
  "sale.name.christmas": "Bonificación de Navidad",
  "sale.name.black-friday-2026": "Bonificación de Black Friday",
  "skins.inviteStats": (f: Fmt, invited: number, rewarded: number, earned: number) =>
    `Invitados: ${f.n(invited)} · Premiados: ${f.n(rewarded)} · Ganado: ${f.n(earned)} créditos`,
  "skins.applyColourFor": (f: Fmt, price: number) => `Aplicar el color · ${f.n(price)} créditos`,

  // ── Menús radiales ─────────────────────────────────────────────────────────────
  "radial.close": "Cerrar",
  "radial.cancel": "Cancelar",
  "radial.upgrade": "Mejorar",
  "radial.build": "Construir",
  "radial.mark": "Marcar",
  "radial.owner": "Propietario",
  "radial.abandon": "Abandonar",
  "radial.auto": "Auto",
  "radial.select": "Elegir",
  "radial.selected": "Elegido",
  "radial.collapse": "Colapsar",
  "radial.unstableIn": (_f: Fmt, duration: string) => `inestable, ${duration} restantes`,
  "radial.unstableBite": (f: Fmt, count: number, duration: string) =>
    `come ${f.n(count)} ${f.plural(count, "megasonda", "megasondas")} en ${duration}`,
  "radial.unstableHold": (f: Fmt, perDay: number) => `${f.n(perDay)} al día para mantenerlo`,
  "radial.blackHole": "Agujero negro",
  "radial.intergalactic": "INTERGALÁCTICO",
  "radial.someIntergalactic": "ALGUNOS ORÍGENES INTERGALÁCTICOS",
  "radial.unreachable": "INALCANZABLE",
  "radial.lostInTransit": (f: Fmt, pct: number) => `se pierde el ${f.n(pct)}% por el camino`,
  "radial.unreachableDetail": "esa galaxia sigue en su período de gracia",
  "rim.give": "Dar",
  "rim.rename": "Nombrar",
  "rim.emote": "Gesto",
  "rim.emoteShield": "Escudo",
  "rim.emoteSwords": "Espadas",
  "rim.emoteAngry": "Enfadado",
  "rim.emoteLaughing": "Risa",
  "rim.emoteQuestion": "Pregunta",
  "rim.emoteExclamation": "Alerta",
  "rim.emoteSkull": "Calavera",
  "rim.emoteBrain": "Cerebro",
  "rim.emoteBomb": "Bomba",
  "radial.takesIt": "lo conquista",
  "radial.levelsUp": "lo mejora",
  "radial.needAtLeast": (f: Fmt, n: number) => `necesita ≥${f.n(n)}`,
  "radial.nothingArrives": "no llega nada",
  "radial.set": "Fijar",
  "radial.upgradeCost": (f: Fmt, held: number, cost: number) => `${f.n(held)} / ${f.n(cost)} sondas`,
  "radial.collapseCost": (f: Fmt, megaprobes: number, threshold: number) =>
    `${f.n(megaprobes)} / ${f.n(threshold)} megasondas`,
  "radial.countingSuns": "contando los soles de esta galaxia",
  "radial.collapseNeedsOwner": "solo el propietario puede colapsar",
  "radial.sunControl": (f: Fmt, friendly: number, required: number) =>
    `${f.n(friendly)} / ${f.n(required)} soles`,

  // ── Pantalla de entrada ────────────────────────────────────────────────────────
  "landing.play": "JUGAR",
  "landing.retry": "REINTENTAR",
  "landing.statusConnecting": "Conectando con el servidor…",
  "landing.statusAccount": "Comprobando tu cuenta…",
  "landing.statusGalaxy": "Cargando la galaxia…",
  "landing.statusEntering": "Entrando en la galaxia…",
  "landing.tagline": "MMO de estrategia espacial gratuito — conquista la galaxia en tu navegador",
  "landing.connectFailed": "No se ha podido conectar. Puede que el servidor esté caído.",
  "landing.generatingWorld": "Generando tu mundo…",
  "attest.checking": "Comprobando tu navegador…",
  "attest.challenge": "Confirma que eres humano para seguir jugando.",
  "attest.required": "Esto requiere una comprobación rápida del navegador. Inténtalo de nuevo.",
  "attest.blocked": "La comprobación del navegador no se completa, así que tus acciones se rechazan. Si usas un bloqueador de scripts, permite challenges.cloudflare.com y recarga.",
  "api.attest.unavailable": "Comprobación del navegador no disponible. Inténtalo más tarde.",
  "api.attest.rejected": "Comprobación del navegador rechazada.",
  "landing.login": "Entrar",
  "landing.skipAsGuest": "Jugar como invitado",
  "landing.guestFailed": "No se ha podido empezar una sesión de invitado.",
  "landing.spawnTimedOut": "El servidor no ha respondido. Inténtalo de nuevo.",
  "landing.guestNeedsAccount": "Este navegador bloquea la comprobación del dispositivo que necesita el modo invitado. Crea una cuenta con tu correo para jugar.",
  "landing.guestDeviceTaken": "Este dispositivo ya tiene una cuenta de invitado. Crea una cuenta con tu correo para jugar.",
  "landing.guestNetworkLimit": "Desde esta red se han creado demasiadas cuentas de invitado hoy. Crea una cuenta con tu correo para jugar.",
  "landing.worldGenerating": "El mundo todavía se está generando. Inténtalo dentro de un momento.",
  "landing.navHome": "Inicio",
  "landing.navHowToPlay": "Cómo se juega",
  "landing.navStrategy": "Estrategia",
  "landing.navLeaderboard": "Clasificación",

  // ── Mapa: modos y lectura del arrastre ─────────────────────────────────────────
  "rim.mapDefault": "Normal",
  "rim.mapStrategic": "Táctico",
  "rim.mapLogistics": "Logístico",
  "rim.noAuto": "SinAuto",
  "rim.clear": "Limpiar",
  "rim.box": "Marco",
  "rim.cursor": "Cursor",
  "canvas.cursorHelp": "Cursor del mapa (M): las flechas van de cuerpo en cuerpo y leen cada uno",
  "rim.boxAdd": "Marco+",

  "drag.auto": "AUTO",
  "drag.firesAt": (f: Fmt, threshold: number, unit: string) =>
    `dispara a ${f.n(threshold)} ${unit}`,
  "drag.releaseOnTarget": "suelta sobre un objetivo",
  "drag.percentOfUnits": (f: Fmt, pct: number, count: number, unit: string) =>
    `${f.n(pct)}% · ${f.n(count)} ${unit}`,
  "drag.unitsAvailable": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} disponibles`,
  "drag.arrivesAs": (f: Fmt, count: number, unit: string) => `llegan como ${f.n(count)} ${unit}`,
  "drag.upTo": (f: Fmt, count: number, unit: string) => `hasta ${f.n(count)} ${unit}`,
  "drag.takesWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · lo conquista`,
  /** Held C on a friendly planet: the exact payload that buys it its next level. */
  "drag.levelsUpWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · lo mejora`,
  "drag.intergalactic": (f: Fmt, pct: number) =>
    `INTERGALÁCTICO - se pierde el ${f.n(pct)}% por el camino`,
  "drag.unreachable": "INALCANZABLE - esa galaxia sigue en su período de gracia",
  "drag.legend": "mantén 0-9 para enviar ese %, C para conquistarlo o mejorarlo, ESPACIO para automatizar",
  "drag.legendTouch": "suelta para elegir cuántas; el dial marca el envío que lo conquista o lo mejora, y tiene Auto",
  "drag.sourcesInRange": (f: Fmt, eligible: number, total: number, noun: string, time: string) =>
    `${f.n(eligible)} de ${f.n(total)} ${noun}${time ? ` · ${time}` : ""}`,

  // ── Mapa: avisos ───────────────────────────────────────────────────────────────
  "toast.autoRelayAt": (f: Fmt, threshold: number) =>
    `Reenvío automático fijado en ${f.n(threshold)} supersondas.`,
  "toast.autoAttackAt": (f: Fmt, threshold: number) =>
    `Ataque automático fijado en ${f.n(threshold)} sondas.`,
  "toast.autoAttackCleared": (f: Fmt, count: number, noun: string) =>
    `Ataque automático quitado en ${f.n(count)} ${noun}.`,
  "toast.autoAttackSetAt": (f: Fmt, count: number, noun: string, threshold: number, unit: string) =>
    `Ataque automático activado en ${f.n(count)} ${noun} a ${f.n(threshold)} ${unit}.`,
  "toast.rateLimited": (f: Fmt, seconds: number) =>
    `Demasiadas acciones a la vez. Las acciones se reanudan en ${f.n(seconds)}s.`,
  "toast.smallSendsPaused": (f: Fmt, seconds: number) =>
    `Envíos pequeños en pausa. Los envíos por debajo del mínimo se reanudan en ${f.n(seconds)}s.`,
  "toast.smallSwarmsHeld": (f: Fmt, count: number, perSecond: number) =>
    `${f.n(count)} enjambres pequeños retenidos: la reserva de enjambres pequeños está agotada. Se recarga ${f.n(perSecond)} por segundo.`,
  "toast.autoUpgradeSet": (f: Fmt, count: number, noun: string) =>
    `Automejora activada en ${f.n(count)} ${noun}.`,
  "toast.autoUpgradeCleared": (f: Fmt, count: number, noun: string) =>
    `Automejora quitada en ${f.n(count)} ${noun}.`,
  "toast.gave": (f: Fmt, count: number, noun: string, name: string) =>
    `${f.n(count)} ${noun} dados a ${name}.`,

  // ── Dar un cuerpo a un miembro del clan ────────────────────────────────────────
  "give.pickTitle": "Dar a",
  "give.noClanmates": "Eres el único miembro de tu clan.",
  "give.confirmTitle": "Dar a un miembro del clan",
  "give.confirmDetail": (f: Fmt, count: number, noun: string, name: string) =>
    `Entregar ${f.n(count)} ${noun} a ${name}. Las sondas y los niveles se mantienen. Se borra cualquier automatización que tengan, y solo ${name} puede devolverlos.`,
  "give.confirm": "Dar",
  "rename.title": "Poner nombre",
  "rename.placeholder": "nombre",
  "rename.hint": (f: Fmt, max: number) =>
    `Hasta ${f.n(max)} caracteres. Cada nombre es único. Déjalo vacío para quitar el nombre.`,
  "rename.error.length": (f: Fmt, max: number) => `Un nombre puede tener como máximo ${f.n(max)} caracteres`,
  "rename.error.taken": "Ese nombre ya está en uso",
  "rename.error.verify": "Verifica tu correo para poner nombres",
  "rename.error.failed": "No se pudo guardar el nombre. Inténtalo de nuevo.",

  "flash.belowMegaprobeFloor": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% no llega a las ${f.n(floor)} supersondas que cuesta una megasonda desde aquí.`,
  "flash.belowSuperProbeFloor": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% no llega a las ${f.n(floor)} sondas que cuesta una supersonda desde aquí.`,
  "flash.belowBorderSuperProbes": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% no llega a las ${f.n(floor)} supersondas que sobreviven a la frontera.`,
  "flash.belowBorderProbes": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% no llega a las ${f.n(floor)} sondas que sobreviven a la frontera.`,
  "flash.unreachableGalaxy":
    "Esa galaxia sigue en su período de gracia. Su frontera destruye todo lo que envíes.",
  "flash.cannotTake": (f: Fmt, count: number, unit: string) =>
    `hacen falta ${f.n(count)} ${unit} para conquistarlo`,
  /** Held C on a friendly planet this source cannot fund a level for. Doubles as the
   *  drag readout line, so the release refuses with the wording the preview showed. */
  "flash.cannotLevelUp": (f: Fmt, count: number, unit: string) =>
    `hacen falta ${f.n(count)} ${unit} para su siguiente nivel`,
  "flash.sunSwarmsTargets": "Los enjambres de sol solo alcanzan soles y agujeros negros.",
  "flash.planetsCannotReachBlackHole":
    "Los planetas no alcanzan un agujero negro. Envía desde un sol.",

  // ── Mapa: barra de selección ───────────────────────────────────────────────────
  "select.clearSelection": "Vaciar la selección",
  "select.upgrade": "Subir de nivel los planetas elegidos (solo los que puedan pagarlo)",
  "select.enableAutoUpgrade": "Activar la automejora en los planetas elegidos",
  "select.disableAutoUpgrade": "Desactivar la automejora en los planetas elegidos",
  "select.removeAutoAttacks": "Quitar los ataques automáticos de la selección",
  "select.give": "Dar los cuerpos elegidos a un miembro del clan",
  "canvas.boxSelectHelp":
    "Selección por marco: arrastra sobre el vacío para elegir tus planetas (B), o tus soles o agujeros negros si el marco no contiene un planeta. Mantén Mayús para añadir a la selección.",
  "canvas.boxSelectAddHelp":
    "Selección por marco, añadiendo: cada marco se suma a la selección en vez de reemplazarla.",
  "rim.linesAll": "Líneas",
  "rim.linesSwarms": "Enjambres",
  "rim.linesNone": "Ocultas",
  "canvas.linesAllHelp": "Líneas: se dibujan automatizaciones y enjambres. Pulsa para ocultar las líneas de automatización.",
  "canvas.linesSwarmsHelp": "Líneas: solo se dibujan los enjambres en vuelo. Pulsa para ocultar todas las líneas.",
  "canvas.linesNoneHelp": "Líneas: ocultas. Los enjambres solo muestran su cabeza y su cantidad. Pulsa para mostrar todas las líneas.",
  "canvas.tapTargetToSend": "toca un objetivo para enviar",
  "rim.zoomIn": "Acercar",
  "rim.zoomOut": "Alejar",
  "canvas.zoomInHelp": "Acercar (+). Mantén pulsado para seguir acercando.",
  "canvas.zoomOutHelp": "Alejar (-). Mantén pulsado para seguir alejando.",
  "radial.baseUpgradeCost": (f: Fmt, held: number, cost: number) =>
    `${f.n(held)} / ${f.n(cost)} supersondas`,
  "canvas.raiseBaseTitle": "¿Levantar una base?",
  "canvas.raiseBaseDetail":
    "Esto coloca una base de nivel 1 tuya en esa celda. No cuesta nada, no contiene supersondas y no produce nada hasta que la proveas. Mientras esté vacía, cualquier carga enemiga puede tomarla.",
  "canvas.raiseBaseConfirm": "Levantar",
  "canvas.abandonBaseTitle": "¿Abandonar esta base?",
  "canvas.abandonBaseDetailEmpty":
    "La base se elimina y su casilla queda libre. Puedes levantar otra enseguida.",
  "canvas.abandonBaseDetailSupplied":
    "La base pasa a ser neutral y pierdes sus supersondas. No paga a nadie y desaparece cuando se vacía.",
  "canvas.abandonBaseConfirm": "Abandonar",
  "flash.raiseNoModifiers": "Levantar una base no consume sondas. Suelta sin mantener ninguna tecla.",
  "canvas.collapseBlackHole": "Colapsar el agujero negro",
  "canvas.collapseWarning": (f: Fmt, before: number, after: number) =>
    `Esto destruye la galaxia entera, todos sus planetas y soles, incluidos los tuyos. Subes un nivel de prestigio: cada sol que controlas genera ${f.n(after)} de energía por minuto en lugar de ${f.n(before)}, para siempre y en todas partes. Cada compañero de clan con un sol en esta galaxia también sube de nivel.`,

  // ── Centro de mando, el resto ──────────────────────────────────────────────────
  "cc.apply": "Aplicar",
  "cc.addFilter": "Añadir filtro",
  "cc.chooseFilterPlaceholder": "Elegir un filtro…",
  "cc.mapSelection": "Selección del mapa",
  "cc.useMapSelection": "Usar la selección del mapa",
  "cc.daysLeft": (f: Fmt, days: number) =>
    `${f.n(days)} ${f.plural(days, "día", "días")} restantes`,
  "cc.haveCredits": (f: Fmt, credits: number) =>
    `Tienes ${f.n(credits)} créditos. Consigue más en el panel Personalizar.`,
  "cc.rentBlurb": (
    f: Fmt,
    monthCredits: number,
    monthDays: number,
    dayCredits: number,
    dayDays: number,
  ) =>
    `El Centro de mando selecciona planetas, soles, agujeros negros y bases por condición y aplica ` +
    `una acción a todos ellos. ${f.n(monthCredits)} créditos por ${f.n(monthDays)} días, o ` +
    `${f.n(dayCredits)} créditos por ${f.n(dayDays)} ${f.plural(dayDays, "día", "días")}. La ` +
    `automatización que configures con él sigue funcionando cuando termina la suscripción.`,
  "cc.rentFor": (f: Fmt, credits: number, days: number) =>
    `Alquilar · ${f.n(credits)} créditos · ${f.n(days)} ${f.plural(days, "día", "días")}`,
  "cc.renewFor": (f: Fmt, credits: number, days: number) =>
    `Renovar · ${f.n(credits)} créditos · ${f.n(days)} ${f.plural(days, "día", "días")}`,
  "cc.rentDetail": (f: Fmt, credits: number, days: number) =>
    `${f.n(credits)} créditos por ${f.n(days)} ${f.plural(days, "día", "días")} de acceso al ` +
    `Centro de mando.`,
  "cc.renewDetail": (f: Fmt, credits: number, days: number, daysLeft: number) =>
    `${f.n(credits)} créditos añaden ${f.n(days)} ${f.plural(days, "día", "días")} a los ` +
    `${f.n(daysLeft)} que te quedan.`,
  "cc.tally": (f: Fmt, matched: number, total: number, noun: string, changing: number) =>
    `${f.n(matched)} de ${f.n(total)} ${noun} ${f.plural(matched, "coincide", "coinciden")} · ${f.n(changing)} ${f.plural(changing, "cambiará", "cambiarán")}`,
  "cc.skippedBelowFloor": (f: Fmt, skipped: number) =>
    `${f.n(skipped)} omitidos: demasiado pequeños para aterrizar o retenidos por la reserva de enjambres pequeños`,
  "cc.countedFirst": (f: Fmt, limit: number, noun: string) =>
    `Solo se han contado los primeros ${f.n(limit)} ${noun}; los totales reales son mayores.`,

  // ── Tiempo relativo ────────────────────────────────────────────────────────────
  "time.justNow": "ahora mismo",
  "time.minutesAgo": (f: Fmt, n: number) => `hace ${f.n(n)} min`,
  "time.hoursAgo": (f: Fmt, n: number) => `hace ${f.n(n)} h`,
  "time.daysAgo": (f: Fmt, n: number) => `hace ${f.n(n)} d`,

  // ── Eventos: títulos ───────────────────────────────────────────────────────────
  "log.title.attacked": "Planeta atacado",
  "log.title.base_raised": "Base levantada",
  "log.title.base_lost": "Base inactiva",
  "log.title.base_expired": "Base eliminada",
  "log.title.base_module": "Módulo construido",
  "log.built.refinery": "Refinería construida",
  "log.built.generator": "Mejorado a Generador",
  "log.built.reactor": "Mejorado a Reactor",
  "log.built.beacon": "Baliza construida",
  "log.built.array": "Mejorado a Matriz",
  "log.built.projector": "Mejorado a Proyector",
  "log.built.shipyard": "Astillero construido",
  "log.built.warpGate": "Mejorado a Puerta de salto",
  "log.built.bastion": "Bastión construido",
  "log.built.citadel": "Mejorado a Ciudadela",

  // Base modules: the Build panel
  "module.refinery": "Refinería",
  "module.generator": "Generador",
  "module.reactor": "Reactor",
  "module.beacon": "Baliza",
  "module.array": "Matriz",
  "module.projector": "Proyector",
  "module.shipyard": "Astillero",
  "module.warpGate": "Puerta de salto",
  "module.bastion": "Bastión",
  "module.citadel": "Ciudadela",
  "build.line.energy": "Energía",
  "build.line.radius": "Radio",
  "build.line.launch": "Lanzamiento",
  "build.line.defence": "Defensa",
  "build.title": (f: Fmt, name: string, level: number) => `${name}, nivel ${f.n(level)}`,
  "build.baseFallback": "Base",
  "build.slotsUsed": (f: Fmt, used: number, total: number) => `${f.n(used)} de ${f.n(total)} ranuras usadas`,
  "build.economy": (f: Fmt, burn: number, pay: number) => `Consume ${f.n(burn)}, aporta ${f.n(pay)} de energía por minuto`,
  "build.nothing": "Nada construido",
  "build.effect.energy": (f: Fmt, n: number) => `${f.n(n)} de energía por minuto`,
  "build.effect.radius": (f: Fmt, r: number) => `Radio tecnológico ${f.n(r)}`,
  "build.effect.shipyard": "Lanza supersondas a soles y agujeros negros",
  "build.effect.warpGate": "Los lanzamientos pueden saltar por cualquier puerta de salto aliada",
  "build.effect.defence": (f: Fmt, mult: number) => `La guarnición cuenta x${f.n(mult)} contra atacantes`,
  "build.action.build": (f: Fmt, step: string, slots: number) =>
    `Construir ${step} (${f.n(slots)} ${f.plural(slots, "ranura", "ranuras")})`,
  "build.action.upgrade": (f: Fmt, step: string, delta: number) =>
    `Mejorar a ${step} (+${f.n(delta)} ${f.plural(delta, "ranura", "ranuras")})`,
  "build.complete": "Completo",
  "build.reason.slots": (f: Fmt, missing: number, level: number) =>
    `Necesita ${f.n(missing)} ${f.plural(missing, "ranura", "ranuras")} más, mejora la base al nivel ${f.n(level)}`,
  "build.reason.full": (f: Fmt, missing: number, max: number) =>
    `Necesita ${f.n(missing)} ${f.plural(missing, "ranura", "ranuras")} más de las que tiene una base de nivel ${f.n(max)}`,
  "build.reason.supply": "Abastece primero la base",
  "build.confirmTitle": (_f: Fmt, step: string, name: string) => `¿Construir ${step} en ${name}?`,
  "build.confirmDetail": (f: Fmt, slots: number) =>
    `Usa ${f.n(slots)} ${f.plural(slots, "ranura", "ranuras")} en total y no se puede quitar.`,
  "build.confirm": "Construir",
  "build.legacyNote": (f: Fmt, energy: number, radius: number) =>
    `Esta base funciona con las reglas antiguas: ${f.n(energy)} de energía por minuto, radio ${f.n(radius)}. Al construir el primer módulo pasa a módulos con todas las ranuras vacías.`,

  // Clan markers
  "marker.title": "Marcador del clan",
  "marker.attack": "Ataque",
  "marker.defend": "Defensa",
  "marker.supply": "Suministro",
  "marker.clear": "Borrar",
  "log.title.clan_marker": "Marcador del clan",
  "log.clanMarker.attack": (_f: Fmt, name: string) => `${name} marcó un cuerpo para atacar`,
  "log.clanMarker.defend": (_f: Fmt, name: string) => `${name} marcó un cuerpo para defender`,
  "log.clanMarker.supply": (_f: Fmt, name: string) => `${name} marcó un cuerpo para abastecer`,
  "clan.markers": "Marcadores",
  "clan.markersEmpty": "No hay marcadores.",
  "clan.markerRow": (f: Fmt, kind: string, body: string, name: string, minutes: number) =>
    `${kind}: ${body}, puesto por ${name}, quedan ${f.n(minutes)} min`,

  // Warp Gate jumps in the send dial
  "jump.label": "Saltar por",
  "jump.none": "Ninguna, vuelo directo",
  "jump.gate": (_f: Fmt, gate: string, owner: string) => `${gate} (${owner})`,
  "jump.loss": (f: Fmt, pct: number) => `Se pierde el ${f.n(pct)}% en el salto`,
  "jump.lossToll": (f: Fmt, pct: number, toll: number) => `Se pierde el ${f.n(pct)}% en el salto y luego el ${f.n(toll)}% en la frontera`,
  "logs.group.bases": "Bases",
  "log.baseRaised": "Base levantada",
  "log.baseLost": "La base perdió todas sus supersondas y se volvió inactiva",
  "log.baseExpired": "La base estuvo vacía demasiado tiempo y se eliminó",
  "log.capturedBase": "Base neutral tomada",
  "log.gaveBase": (f: Fmt, count: string, name: string) => `Diste ${f.n(Number(count))} base(s) a ${name}`,
  "log.receivedBase": (f: Fmt, count: string, name: string) => `Recibiste ${f.n(Number(count))} base(s) de ${name}`,
  "log.title.conquered": "Planeta conquistado",
  "log.title.lost": "Planeta perdido",
  "log.title.supported": "Planeta reforzado",
  "log.title.incoming": "Ataque en camino",
  "log.title.sun_attacked": "Sol atacado",
  "log.title.sun_conquered": "Sol conquistado",
  "log.title.sun_lost": "Sol perdido",
  "log.title.sun_supported": "Sol reforzado",
  "log.title.sun_incoming": "Ataque a un sol en camino",
  "log.title.bh_attacked": "Agujero negro atacado",
  "log.title.bh_conquered": "Agujero negro conquistado",
  "log.title.bh_lost": "Agujero negro perdido",
  "log.title.bh_supported": "Agujero negro reforzado",
  "log.title.bh_incoming": "Ataque a un agujero negro en camino",
  "log.title.bh_unstable": "Agujero negro inestable",
  "log.title.bh_collapsed": "Galaxia colapsada",
  "log.title.clan_invite": "Invitación de clan",
  "log.title.clan_joined": "Nuevo miembro del clan",
  "log.title.clan_kicked": "Expulsado del clan",
  "log.title.gave": "Cedido",
  "log.title.received": "Recibido",
  "log.title.meteorite": "Meteorito cobrado",
  "log.title.referral": "Invitación recompensada",
  "log.title.command": "Centro de mando",
  "log.title.default": "Evento",

  // ── Eventos: textos ────────────────────────────────────────────────────────────
  "log.incoming": (f: Fmt, name: string, probes: string) =>
    `${name} ha lanzado ${f.n(+probes)} ${f.plural(+probes, "sonda", "sondas")}`,
  "log.sunIncoming": (f: Fmt, name: string, probes: string) =>
    `${name} ha lanzado ${f.n(+probes)} ${f.plural(+probes, "sonda", "sondas")} contra tu sol`,
  "log.bhIncoming": (f: Fmt, name: string, probes: string) =>
    `${name} ha lanzado ${f.n(+probes)} ${f.plural(+probes, "supersonda", "supersondas")} contra el agujero negro`,

  "log.sentProbes": (f: Fmt, name: string, n: string) =>
    `${name} ha enviado ${f.n(+n)} ${f.plural(+n, "sonda", "sondas")}`,
  "log.sentSuperProbes": (f: Fmt, name: string, n: string) =>
    `${name} ha enviado ${f.n(+n)} ${f.plural(+n, "supersonda", "supersondas")}`,
  "log.sentMegaprobes": (f: Fmt, name: string, n: string) =>
    `${name} ha enviado ${f.n(+n)} ${f.plural(+n, "megasonda", "megasondas")}`,

  "log.repeat": (f: Fmt, sentence: string, n: string) =>
    `${sentence} (${f.n(+n)} ${f.plural(+n, "vez", "veces")})`,

  "log.takenFrom": (_f: Fmt, name: string) => `Arrebatado a ${name}`,
  "log.lostTo": (_f: Fmt, name: string) => `Perdido ante ${name}`,
  "log.capturedNeutralPlanet": "Planeta sin dueño ocupado",
  "log.capturedNeutralSun": "Sol sin dueño ocupado con supersondas",
  "log.capturedNeutralBlackHole": "Agujero negro sin dueño ocupado",
  "log.blackHoleUnstable": (f: Fmt, hours: string) =>
    `Está consumiendo su guarnición. Quedan ${f.n(+hours)} ${f.plural(+hours, "hora", "horas")} al ritmo actual`,
  "log.blackHoleCollapsed": "Se acabó la guarnición. La galaxia colapsó y no pagó a nadie",
  "log.collapsePrestige": (f: Fmt, rate: string) =>
    `+1 de prestigio. Cada sol que tengas produce ahora ${f.n(+rate)} de energía por minuto`,
  "log.sunConqueredFrom": (_f: Fmt, name: string) => `Conquistado con supersondas a ${name}`,
  "log.sunLostTo": (_f: Fmt, name: string) => `Perdido ante un ataque de supersondas de ${name}`,

  "log.meteorite": (f: Fmt, credits: string) =>
    `+${f.n(+credits)} ${f.plural(+credits, "crédito", "créditos")}`,
  "log.referral": (f: Fmt, name: string, energy: string, credits: string) =>
    `${name} ha alcanzado ${f.n(+energy)} de energía. +${f.n(+credits)} ${f.plural(+credits, "crédito", "créditos")}`,

  "log.clanInvite": (_f: Fmt, clan: string, sender: string) => `${clan} — ${sender}`,
  "log.clanJoined": (_f: Fmt, joiner: string, clan: string) => `${joiner} — ${clan}`,
  "log.clanKicked": (_f: Fmt, clan: string, leader: string) => `${clan} — ${leader}`,

  // Un solo par de tipos de registro cubre los tres cuerpos, así que el cuerpo va en la
  // clave y no en un argumento: es la única forma de que cada idioma coloque el sustantivo
  // donde su gramática lo pide.
  "log.gavePlanet": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "planeta", "planetas")} dados a ${name}`,
  "log.receivedPlanet": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "planeta", "planetas")} recibidos de ${name}`,
  "log.gaveSun": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "sol", "soles")} dados a ${name}`,
  "log.receivedSun": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "sol", "soles")} recibidos de ${name}`,
  "log.gaveBlackHole": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "agujero negro", "agujeros negros")} dados a ${name}`,
  "log.receivedBlackHole": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "agujero negro", "agujeros negros")} recibidos de ${name}`,

  "log.command": (f: Fmt, subject: string, changed: string, matched: string) =>
    `${f.n(+changed)} ${subjectNoun(f, subject, +changed)} ${f.plural(+changed, "cambiado", "cambiados")} de ${f.n(+matched)} coincidentes`,
  "log.commandSkipped": (
    f: Fmt,
    subject: string,
    changed: string,
    matched: string,
    skipped: string,
  ) =>
    `${f.n(+changed)} ${subjectNoun(f, subject, +changed)} ${f.plural(+changed, "cambiado", "cambiados")} de ${f.n(+matched)} coincidentes, ${f.n(+skipped)} omitidos por ser demasiado pequeños o quedar retenidos`,
  "log.commandOutOfCpu": (
    f: Fmt,
    subject: string,
    changed: string,
    matched: string,
    skipped?: string,
  ) =>
    `${es["log.command"](f, subject, changed, matched)}, detenido al agotarse la CPU${skipped && +skipped > 0 ? `, ${f.n(+skipped)} omitidos por ser demasiado pequeños o quedar retenidos` : ""}`,

  // ── Acciones rechazadas y confirmaciones ──────────────────────────────────────────
  "common.cannotUndo": "Entiendo que esto no se puede deshacer.",
  "fail.clanCreate": "No se pudo crear el clan. Puede que el nombre ya exista.",
  "fail.clanLeave": "No se pudo abandonar el clan.",
  "fail.clanDisband": "No se pudo disolver el clan.",
  "fail.clanJoin": (f: Fmt, max: number) =>
    `No se pudo unir al clan. Un clan admite como máximo ${f.n(max)} miembros y puede que este esté lleno.`,
  "fail.skipTutorial": "No se pudo saltar el tutorial.",
  "fail.clanDecline": "No se pudo rechazar la invitación.",
  "fail.clanInvite": "Invitación rechazada. Puede que el clan esté lleno o que el jugador ya esté invitado o en un clan.",
  "fail.clanWithdraw": "No se pudo cancelar la invitación.",
  "fail.clanRole": "No se pudo cambiar el rol.",
  "fail.clanKick": "No se pudo expulsar al jugador del clan.",
  "fail.chatSend": "Mensaje no enviado.",
  "fail.chatTooFast": "Envías demasiado rápido. Espera unos segundos.",
  "fail.chatDuplicate": "Acabas de enviar ese mensaje.",
  "fail.cosmetic": "No se pudo aplicar el cambio.",
  "fail.emote": "Gesto rechazado.",
  "fail.purchase": "Compra rechazada. No se gastaron créditos.",
  "fail.checkout": "No se pudo abrir el pago. Inténtalo de nuevo.",
  "fail.techUpgrade": "Mejora rechazada. No se gastó energía.",
  "fail.techReset": "Reinicio rechazado. No se gastaron créditos.",
  "fail.setting": "No se pudo guardar el ajuste.",
  "fail.upgrade": "Mejora rechazada.",
  "fail.abandon": "Abandono rechazado.",
  "fail.build": "Construcción rechazada.",
  "fail.jump": "Salto rechazado.",
  "fail.send": "Envío rechazado.",
  "fail.marker": "Marcador rechazado.",
  "fail.collapse": "Colapso rechazado. No se destruyó nada.",
  "fail.give": "Entrega rechazada. Nada cambió de manos.",
  "fail.rent": "Compra del Centro de mando rechazada. No se gastaron créditos.",
  "fail.boost": "Compra del impulso rechazada. No se gastaron créditos.",
  "fail.presetDelete": (_f: Fmt, name: string) => `No se pudo eliminar "${name}".`,
  "confirm.disbandTitle": "Disolver el clan",
  "confirm.disbandDetail": (_f: Fmt, name: string) => `${name} se elimina junto con sus invitaciones pendientes y todos los miembros lo abandonan. Los soles controlados junto con antiguos compañeros se recalculan y pueden cambiar de manos.`,
  "confirm.leaveTitle": "Abandonar el clan",
  "confirm.leaveDetail": (_f: Fmt, name: string) => `Abandonas ${name}. Para volver necesitas una nueva invitación. Los soles controlados junto con sus miembros se recalculan y pueden cambiar de manos.`,
  "confirm.kickTitle": (_f: Fmt, name: string) => `Expulsar a ${name} del clan`,
  "confirm.kickDetail": "Para volver necesitará una nueva invitación. Los soles controlados en conjunto se recalculan y pueden cambiar de manos.",
  "confirm.presetDeleteDetail": "Se eliminan el preajuste y su programación.",
  "common.delete": "Eliminar",

  // ── Motivos de botones desactivados ───────────────────────────────────────────────
  "skins.notEnoughCredits": (f: Fmt, price: number, have: number) => `Necesita ${f.n(price)} créditos. Tienes ${f.n(have)}.`,

  // ── Problemas con las notificaciones push ─────────────────────────────────────────
  "logs.pushDenied": "Las notificaciones de este sitio están bloqueadas en los ajustes del navegador.",
  "logs.pushFailed": "No se pudieron activar las notificaciones. Inténtalo de nuevo.",

  // ── Resultado del Centro de mando ─────────────────────────────────────────────────
  "cc.ran": (_f: Fmt, action: string) => `"${action}" se ejecutó. Lo que cambió está en Registro.`,
  "cc.runFailed": (_f: Fmt, action: string) => `"${action}" fue rechazado. No cambió nada y no se gastó CPU.`,

  // ── Nuevas claves ──────────────────────────────────────────────────────────────────
  "select.count": (f: Fmt, n: number, noun: string) => `${f.n(n)} ${noun} seleccionados`,
  "canvas.mapModeTitle": (_f: Fmt, label: string) => `Mapa: ${label}`,
  "clan.sentInvites": "Invitaciones enviadas",
  "clan.full": (f: Fmt, max: number) => `El clan está lleno (${f.n(max)} miembros).`,
  "installPrompt.dontShow": "No volver a mostrar",
  "shortcuts.title": "Teclado y ratón",
  "shortcuts.open": "Atajos",
  "shortcuts.pan": "WASD, o las flechas fuera del modo cursor de mapa: mover la cámara",
  "shortcuts.zoom": "Más y menos, o rueda del ratón: hacer zoom",
  "shortcuts.box": "B: activar o desactivar la selección por marco. Mayús mientras se arrastra añade a la selección",
  "shortcuts.ctrlDrag": "Ctrl o Cmd y arrastrar: marco sin activar el modo, siempre añade",
  "shortcuts.digits": "0 a 9 mientras se arrastra un lanzamiento: enviar del 10% al 90%, 0 lo envía todo",
  "shortcuts.exact": "C mientras se arrastra un lanzamiento: enviar justo lo necesario para tomar el objetivo o subirlo de nivel",
  "shortcuts.space": "Espacio mientras se arrastra un lanzamiento: fijar una automatización en lugar de lanzar una vez",
  "shortcuts.escape": "Escape: cerrar el diálogo, panel o menú de arriba, después vaciar la selección",
  "shortcuts.enemy": "Clic en un cuerpo enemigo: abre la tarjeta de su propietario",
  "shortcuts.help": "?: mostrar esta lista",
  "shortcuts.mapFocus": "M, Tab o el botón Cursor: activar o desactivar el modo cursor de mapa. Las flechas van entonces de cuerpo en cuerpo y leen cada uno",
  "shortcuts.mapShift": "Mayús y una flecha en el mapa: pasar solo a cuerpos con el mismo propietario que este",
  "shortcuts.mapPages": "Re Pág y Av Pág en el mapa: recorrer tus propios cuerpos. Inicio salta al más fuerte",
  "shortcuts.mapInfo": "R en el mapa: qué hay alrededor, por dirección. L: dónde está esto en la galaxia. I: ataques entrantes",
  "shortcuts.mapSend": "Espacio en el modo cursor de mapa: añadir el cuerpo a la selección o sacarlo de ella. Intro: hace lo que haría un toque ahí, que envía la selección cuando hay una",
  "a11y.mapRole": "mapa de la galaxia",
  "a11y.mapCursorLabel": "Mapa de la galaxia. Pulsa M para el cursor de mapa: las flechas pasan de un cuerpo a otro, R lee lo que hay alrededor, L dónde estás, I ataques entrantes. Espacio selecciona, Intro actúa. El signo de interrogación lista todas las teclas.",
  "cursor.on": "Cursor de mapa activado.",
  "cursor.off": "Cursor de mapa desactivado.",
  "cursor.empty": "Todavía no hay nada cargado aquí. Prueba una flecha o Inicio.",
  "cursor.dir.n": "norte",
  "cursor.dir.ne": "noreste",
  "cursor.dir.e": "este",
  "cursor.dir.se": "sureste",
  "cursor.dir.s": "sur",
  "cursor.dir.sw": "suroeste",
  "cursor.dir.w": "oeste",
  "cursor.dir.nw": "noroeste",
  "cursor.rel.self": "tú",
  "cursor.rel.ally": "aliado",
  "cursor.rel.enemy": "enemigo",
  "cursor.rel.neutral": "neutral",
  "cursor.bodyHead": (_f: Fmt, relation: string, kind: string) => `${kind} (${relation})`,
  "cursor.level": (f: Fmt, level: number) => `nivel ${f.n(level)}`,
  "cursor.owner": (_f: Fmt, name: string) => `propietario ${name}`,
  "cursor.step": (f: Fmt, dir: string, cells: number, body: string) =>
    `${dir}, ${f.n(cells)} ${f.plural(cells, "celda", "celdas")}: ${body}`,
  "cursor.nothing": (_f: Fmt, dir: string) => `Nada cargado hacia el ${dir}. Moviendo la vista hacia el ${dir}.`,
  "cursor.noOwn": "No tienes nada en el mapa.",
  "cursor.radarHead": (f: Fmt, radius: number) => `Dentro de ${f.n(radius)} celdas`,
  "cursor.radarEmpty": (f: Fmt, radius: number) => `Nada cargado dentro de ${f.n(radius)} celdas.`,
  "cursor.radarSector": (f: Fmt, dir: string, counts: string, nearest: number) =>
    `${dir}: ${counts}, el más cercano a ${f.n(nearest)} ${f.plural(nearest, "celda", "celdas")}`,
  "cursor.radar.self": (f: Fmt, n: number) => `${f.n(n)} tuyos`,
  "cursor.radar.ally": (f: Fmt, n: number) => `${f.n(n)} aliados`,
  "cursor.radar.enemy": (f: Fmt, n: number) => `${f.n(n)} enemigos`,
  "cursor.radar.neutral": (f: Fmt, n: number) => `${f.n(n)} neutrales`,
  "cursor.whereGalaxy": (f: Fmt, cells: number, dir: string, galaxy: bigint, toEdge: number) =>
    `Galaxia ${f.n(galaxy)}, ${f.n(cells)} celdas al ${dir} de su centro, ${f.n(toEdge)} celdas antes de su borde`,
  "cursor.whereCentre": (f: Fmt, galaxy: bigint, toEdge: number) =>
    `El centro de la galaxia ${f.n(galaxy)}, a ${f.n(toEdge)} celdas de su borde`,
  "cursor.whereDeep": (f: Fmt, galaxy: bigint, toEdge: number, dir: string) =>
    `Espacio profundo. El borde de la galaxia ${f.n(galaxy)} está a ${f.n(toEdge)} celdas al ${dir}`,
  "cursor.whereNowhere": "Espacio profundo, ninguna galaxia cargada",
  "cursor.nearestOwn": (f: Fmt, cells: number, dir: string) =>
    `Tu cuerpo más cercano está a ${f.n(cells)} ${f.plural(cells, "celda", "celdas")} al ${dir}`,
  "cursor.incoming": (f: Fmt, n: number) => `${f.n(n)} ${f.plural(n, "enjambre hostil", "enjambres hostiles")} en camino`,
  "cursor.incomingOne": (f: Fmt, probes: number, dir: string, seconds: number, target: string) =>
    `${f.n(probes)} desde el ${dir}, llegando en ${f.duration(seconds * 1000)}${target ? ` a ${target}` : ""}`,
  "cursor.incomingNone": "Ningún enjambre hostil en camino.",
  "cursor.cannotSend": "La selección no puede enviar aquí.",
  "cursor.outOfRange": "Fuera del alcance de la selección.",
  "cursor.sendTime": (_f: Fmt, time: string) => `Un envío tarda ${time}`,
  "cursor.changedHands": (_f: Fmt, body: string) => `Cambió de manos: ${body}`,
  "cursor.selection": (f: Fmt, n: number) => `${f.n(n)} seleccionados`,
  "cursor.cannotSelect": "Este cuerpo no se puede seleccionar.",
  "cursor.noMenu": "Este cuerpo no tiene menú.",

  // ── Visibilidad ───────────────────────────────────────────────────────────────────
  "skins.previewing": "Solo es una vista previa. No se compra ni se equipa nada hasta que pulses un botón.",
  "common.previousPage": "Página anterior",
  "common.nextPage": "Página siguiente",

  // ── Nombres de cosméticos ─────────────────────────────────────────────────────────
  "skins.none": "Ninguno",

  // ── Dial de ataque ────────────────────────────────────────────────────────────────
  "radial.send": "Enviar",
  "radial.clearAutoTitle": "Quitar la automatización",
  "radial.clearAutoDetail": "Las fuentes dejan de enviar solas a este objetivo. Puedes volver a fijarla desde el dial.",

  // ── Gestos táctiles ───────────────────────────────────────────────────────────────
  "drop.cometFromSun": "Los enjambres de sol no alcanzan un cometa. Envía desde un planeta.",
  "drop.blackHoleFromPlanet": "Los planetas no alcanzan un agujero negro. Envía desde un sol.",
  "drop.baseFromSun": "Los enjambres de sol no alcanzan una base. Envía desde un planeta.",
  "drop.planetFromSun": "Los enjambres de sol solo alcanzan soles y agujeros negros.",
  "drop.planetFromBase": "Un astillero solo alcanza soles, agujeros negros y puertas de salto aliadas.",
  "toast.zoomInToLaunch": "Acerca el zoom para lanzar. Tan alejado, arrastrar mueve el mapa.",
  "toast.tapTargetToSend": "Toca el planeta al que enviar las sondas. Toca este planeta otra vez para cancelar.",
  "radial.reinforce": "Reforzar",
  "canvas.tapToEditSelection": "arrastra para enviar, toca los tuyos para añadir o quitar",

  // ── Motivos táctiles ──────────────────────────────────────────────────────────────
  "select.allMaxed": "Todos los planetas seleccionados están al nivel máximo, no hay nada que automatizar.",
  "select.noAutoToClear": "Ningún cuerpo seleccionado tiene una automatización que quitar.",
  "logs.showOnMap": "Mostrar en el mapa",

  // ── Motivos del dial ──────────────────────────────────────────────────────────────
  "radial.autoUnreachable": "Aún no hay automatización hacia este objetivo: su galaxia sigue en su período de gracia.",

  // ── Accesibilidad y juego por teclado ──────────────────────────────────────────────
  "a11y.withUnread": (_f: Fmt, name: string) => `${name}, no leído`,
  "a11y.guestAccount": (_f: Fmt, name: string) => `${name}, cuenta de invitado`,
  "a11y.mainNav": "Principal",
  "a11y.mapLabel": "Mapa de la galaxia. Usa el panel Enfoque (F) para actuar en tus planetas y soles por teclado.",
  "a11y.skipToFocus": "Ir al panel Enfoque",
  "a11y.rank": "Rango",
  "a11y.you": "(tú)",
  "a11y.done": "hecho",
  "a11y.bodyMenu": (_f: Fmt, kind: string) => `menú de ${kind}`,
  "a11y.sortedAsc": "ordenado ascendente",
  "a11y.sortedDesc": "ordenado descendente",
  "a11y.dialSendLabel": "Sondas para enviar",
  "a11y.dialThresholdLabel": "Umbral de automatización",
  "a11y.dialThreshold": (f: Fmt, value: number, unit: string) => `${f.n(value)} ${unit}`,
  "a11y.dialExact": (f: Fmt, label: string, probes: number) => `${label}: ${f.n(probes)} sondas`,
  "a11y.dialNothing": (f: Fmt, percent: number) => `${f.n(percent)}%, nada llega`,
  "a11y.dialPercent": (f: Fmt, percent: number, sent: number, arriving: number, time: string) =>
    `${f.n(percent)}%, envía ${f.n(sent)}, aproximadamente ${f.n(arriving)} llegan${time ? `, ${time} viaje` : ""}`,
  "a11y.announceEvents": "Leer eventos del juego para lectores de pantalla",
  "focus.actions": "Acciones",
  "focus.actionsFor": (_f: Fmt, body: string) => `Acciones para ${body}`,
  "focus.targets": "Objetivos",
  "focus.targetsFor": (_f: Fmt, body: string) => `Objetivos para ${body}`,
  "focus.selectBody": (_f: Fmt, body: string) => `Seleccionar ${body}`,
  "focus.selectAll": (_f: Fmt, count: string, noun: string) => `Seleccionar todo el filtro: ${count} ${noun}`,
  "focus.deselectAll": (_f: Fmt, count: string, noun: string) => `Deseleccionar todo el filtro: ${count} ${noun}`,
  "focus.showOnMap": (_f: Fmt, body: string) => `${body}, mostrar en el mapa`,
  "focus.filters": "Filtro",
  "focus.filters.active": "Filtro (activado)",
  "focus.filter.search": "ID o nombre",
  "focus.filter.minProbes": "Al menos sondas",
  "focus.filter.minLevel": "Nivel desde",
  "focus.filter.maxLevel": "Nivel hasta",
  "focus.filter.galaxy": "Galaxia",
  "focus.filter.galaxyAny": "Cualquiera",
  "focus.filter.galaxyN": (_f: Fmt, id: string) => `Galaxia ${id}`,
  "focus.filter.auto": "Automatización",
  "focus.filter.clear": "Limpiar filtros",
  "focus.auto.any": "Cualquiera",
  "focus.auto.upgradeOn": "Automejora activada",
  "focus.auto.upgradeOff": "Automejora desactivada",
  "focus.auto.attackOn": "Ataque automático activado",
  "focus.auto.attackOff": "Ataque automático desactivado",
  "focus.auto.relayOn": "Relé activado",
  "focus.auto.relayOff": "Relé desactivado",
  "focus.count": (_f: Fmt, shown: string, total: string, noun: string) => `${shown} de ${total} ${noun}`,
  "focus.col.distance": "Dist.",
  "focus.bodies.noMatch": "Nada coincide con el filtro.",
  "focus.targets.note": "Objetivos cerca de este cuerpo que se han cargado en el mapa, más cercanos primero.",
  "focus.targets.empty": "Nada al alcance se ha cargado aún.",
  "focus.targets.heading": "Objetivos",
  "focus.targets.count": (_f: Fmt, n: string) => `${n} objetivos listados`,
  "focus.rel.self": (_f: Fmt, kind: string) => `Tu ${kind}`,
  "focus.rel.ally": (_f: Fmt, kind: string) => `${kind} del clan`,
  "focus.rel.enemy": (_f: Fmt, kind: string) => `${kind} enemigo`,
  "focus.rel.neutral": (_f: Fmt, kind: string) => `${kind} neutral`,
  "focus.target.garrison": (f: Fmt, probes: number) => `${f.n(probes)} sondas`,
  "focus.target.distance": (f: Fmt, cells: number) => `a ${f.n(cells)} celdas`,
  "focus.target.travel": (_f: Fmt, time: string) => `${time} viaje`,
  "focus.target.toll": (f: Fmt, pct: number) => `${f.n(pct)}% perdidas en la frontera`,
  "focus.target.outOfRange": "fuera de alcance",
  "focus.target.takesIt": (f: Fmt, probes: number) => `${f.n(probes)} sondas lo toman`,
  "focus.target.levelsUp": (f: Fmt, probes: number) => `${f.n(probes)} sondas lo suben de nivel`,
  "focus.target.send": "Enviar…",
  "focus.target.sendTo": (_f: Fmt, target: string) => `Enviar a ${target}`,

  // ── Moderación ────────────────────────────────────────────────────────────────────
  "panel.moderation": "Moderación",
  "mod.section": "Moderación",
  "mod.badge": "Mod",
  "mod.action": "Acción",
  "mod.duration": "Duración",
  "mod.reason": "Motivo (obligatorio)",
  "mod.needsSecond": "Necesita un segundo moderador. Se ejecuta cuando otro moderador la aprueba.",
  "mod.propose": "Proponer",
  "mod.apply": "Aplicar",
  "mod.proposed": "Propuesta enviada. Se ejecuta cuando otro moderador la aprueba.",
  "mod.done": "Hecho.",
  "mod.failed": "La acción de moderación ha fallado.",
  "mod.removeDetail": "Todo lo que posee este jugador pasa a ser neutral, se eliminan sus automatizaciones y su pertenencia al clan, y queda vetado de forma permanente, junto con su dirección de correo y su dispositivo.",
  "mod.resetAutomationsDetail": "Borra todas las automatizaciones de relé y de mejora de este jugador y quita la programación de sus preajustes del Centro de mando.",
  "mod.kind.warn": "Advertir",
  "mod.kind.deleteChat": "Borrar mensaje",
  "mod.kind.resetName": "Restablecer nombre",
  "mod.kind.mute": "Silenciar",
  "mod.kind.unmute": "Quitar el silencio",
  "mod.kind.ban": "Vetar",
  "mod.kind.liftBan": "Levantar el veto",
  "mod.kind.resetAutomations": "Restablecer automatizaciones",
  "mod.kind.remove": "Expulsar del juego",
  "mod.kind.grant": "Nombrado moderador",
  "mod.kind.revoke": "Ya no es moderador",
  "mod.kind.dismissReports": "Denuncias descartadas",
  "mod.kind.unknown": "Acción desconocida",
  "mod.proposals": "Esperando a un segundo moderador",
  "mod.noProposals": "Nada pendiente.",
  "mod.proposedBy": (_f: Fmt, name: string) => `Propuesto por ${name}`,
  "mod.withdraw": "Retirar",
  "mod.approve": "Aprobar",
  "mod.log": "Registro de moderación",
  "mod.noLog": "Aún no hay acciones de moderación.",
  "mod.by": (_f: Fmt, name: string) => `por ${name}`,
  "mod.byTwo": (_f: Fmt, name: string, approver: string) => `por ${name}, aprobado por ${approver}`,
  "mod.owner": "el dueño",
  "mod.delete": "Borrar",
  "mod.deleteTitle": "¿Borrar este mensaje?",
  "mod.chatDeleteReason": "Normas del chat",
  "ban.title": "Estás vetado",
  "ban.permanent": "Te han expulsado del juego.",
  "ban.until": (_f: Fmt, left: string) => `Tu veto termina en ${left}.`,
  "ban.device": "Esta cuenta o dispositivo ya no puede jugar.",
  "ban.reason": (_f: Fmt, reason: string) => `Motivo: ${reason}`,
  "ban.automationsRun": "Tus automatizaciones siguen funcionando mientras estés vetado.",
  "warning.title": "Advertencia de un moderador",
  "warning.dismiss": "Entendido",
  "player.removed": "Expulsado del juego",
  "player.bannedFor": (_f: Fmt, left: string) => `Vetado, termina en ${left}`,
  "player.mutedFor": (_f: Fmt, left: string) => `Silenciado, termina en ${left}`,
  "chat.muted": (_f: Fmt, left: string) => `Estás silenciado. Termina en ${left}.`,
  "fail.chatMuted": "Estás silenciado y no puedes escribir en el chat.",
  "fail.banned": "Estás vetado.",
  "mod.reports": "Denuncias",
  "mod.noReports": "No hay denuncias abiertas.",
  "mod.reportCount": (f: Fmt, n: number) => f.plural(n, `${f.n(n)} denuncia`, `${f.n(n)} denuncias`),
  "mod.openCard": "Abrir ficha",
  "mod.dismiss": "Descartar",
  "mod.dismissReason": "Revisada, sin acción",
  "report.button": "Denunciar",
  "report.title": (_f: Fmt, name: string) => `Denunciar a ${name}`,
  "report.detail": "Solo los moderadores ven las denuncias. Se cierra cuando un moderador actúa contra este jugador o la descarta.",
  "report.category": "Motivo",
  "report.text": "Qué ha pasado (opcional)",
  "report.send": "Enviar denuncia",
  "report.sent": "Denuncia enviada a los moderadores.",
  "report.failed": "No se ha podido enviar la denuncia.",
  "report.already": "Ya has denunciado a este jugador.",
  "report.cat.cheating": "Trampas o bots",
  "report.cat.chat": "Chat abusivo",
  "report.cat.name": "Nombre ofensivo",
  "report.cat.griefing": "Acoso a otros jugadores",
  "report.cat.other": "Otro",
  "report.cat.automatic": "Automático: límite de frecuencia",

  // ── Título de la página ───────────────────────────────────────────────────────────
  "a11y.pageTitle": "Jugar a Swarm MMO",
};

/** El sustantivo que cuenta el resumen del Centro de mando. */
function subjectNoun(f: Fmt, subject: string, count: number): string {
  if (subject === "sun") return es["noun.sun"](f, count);
  if (subject === "blackhole") return es["noun.blackhole"](f, count);
  if (subject === "base") return es["noun.base"](f, count);
  return es["noun.planet"](f, count);
}
