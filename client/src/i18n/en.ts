// The English catalogue. This object is the schema: every other locale is typed against it
// (see types.ts), so a missing key is a compile error rather than an English word turning
// up in the middle of a translated panel.
//
// Deliberately not `as const`. TypeScript widens the property types to `string`, which
// makes Catalog a *shape*; with `as const` every entry would be a literal type and a
// German catalogue would be required to contain the English words.
//
// Entries are either a plain string or a function of (Fmt, ...args). Functions rather than
// "{name} sent {n} probes" templates: no interpolation syntax to parse or escape, the
// argument list is type-checked at every call site, and a translator can reorder a
// sentence freely because they are writing the whole sentence.
//
// No React import, no window access: client/server.ts loads this in Node to render push
// notifications, so it must stay free of both.
import { MAX_LEVEL } from "../constants.js";
import type { Fmt } from "./format.js";
import { techNameKey } from "../techTree.js";

export const en = {
  // ── Nouns ──────────────────────────────────────────────────────────────────────
  // One entry per countable thing, replacing the plural ternaries that were spread
  // across GameCanvas, commandCenter and the Rust module.
  "noun.planet": (f: Fmt, n: number) => f.plural(n, "planet", "planets"),
  "noun.sun": (f: Fmt, n: number) => f.plural(n, "sun", "suns"),
  "noun.blackhole": (f: Fmt, n: number) => f.plural(n, "black hole", "black holes"),
  "noun.base": (f: Fmt, n: number) => f.plural(n, "base", "bases"),
  "noun.comet": (f: Fmt, n: number) => f.plural(n, "meteorite", "meteorites"),
  "noun.probe": (f: Fmt, n: number) => f.plural(n, "probe", "probes"),
  "noun.superProbe": (f: Fmt, n: number) => f.plural(n, "super-probe", "super-probes"),
  "noun.megaprobe": (f: Fmt, n: number) => f.plural(n, "megaprobe", "megaprobes"),
  "noun.credit": (f: Fmt, n: number) => f.plural(n, "credit", "credits"),
  "noun.member": (f: Fmt, n: number) => f.plural(n, "member", "members"),

  // ── Icon-button rim labels ─────────────────────────────────────────────────────
  // Length-constrained: these curve along the lower rim of a round button and neither
  // wrap nor clip. See limits.ts, which pairs this prefix with the budget and has a test
  // that enforces it across every locale and against the pseudo-locale.
  "rim.help": "Help",
  "rim.focus": "Focus",
  "rim.ranks": "Ranks",
  "rim.clan": "Clan",
  "rim.tech": "Tech",
  "rim.command": "Command",
  "rim.skins": "Customize",
  "rim.logs": "Logs",
  "rim.chat": "Chat",
  "rim.account": "Account",

  // ── Tooltips on the same buttons ───────────────────────────────────────────────
  // Not length-constrained, so they can say more than the rim label does.
  "topbar.help": "How to play",
  "topbar.focus": "Focus",
  "topbar.ranks": "Leaderboard",
  "topbar.clan": "Clan",
  "topbar.tech": "Tech upgrades",
  "topbar.command": "Command Center",
  "topbar.skins": "Customize",
  "topbar.logs": "Logs",
  "topbar.chat": "Chat",
  "topbar.account": "Account",

  // ── Panel titles ───────────────────────────────────────────────────────────────
  "panel.logs": "Logs",
  "panel.chat": "Chat",
  "logs.empty": "No logs yet",
  "logs.push": "Push notifications",
  "logs.subscriptions": "Subscriptions",
  // Subscription groups. Keyed by the group's own key in logTypes.ts, which is typed
  // against this catalogue, so a group without a heading here fails to compile.
  "logs.group.planets": "Planets",
  "logs.group.suns": "Suns",
  "logs.group.blackHoles": "Black holes",
  "logs.group.clan": "Clan",
  "logs.group.other": "Other",

  // ── Focus panel ─────────────────────────────────────────────────────────────────
  "panel.focus": "Focus",
  // ── Recording ──
  "panel.record": "Record",
  "rim.record": "Record",
  "canvas.recordHelp": "Record a clip of the map (V)",
  "record.frame": "Frame",
  "record.aspect.portrait": "Portrait 9:16",
  "record.aspect.landscape": "Landscape 16:9",
  "record.aspect.square": "Square",
  "record.length": "Length",
  "record.camera": "Camera",
  "record.cam.manual": "Manual",
  "record.cam.director": "Director",
  "record.cam.follow": "Selection",
  "record.cam.nextLaunch": "Next launch",
  "record.cam.waiting": "Waiting for your next launch",
  "record.scope.mine": "My side",
  "record.scope.all": "Everyone",
  "record.kind.fight": "Fights",
  "record.kind.blackHole": "Black holes",
  "record.kind.meteorite": "Meteorites",
  "record.kind.base": "Neutral bases",
  "record.upcoming": "Landing soon",
  "record.upcoming.empty": "No attacks in flight nearby",
  "record.move": "Camera move",
  "record.move.start": "Set start",
  "record.move.end": "Set end",
  "record.move.play": "Play move",
  "record.captions": "Captions",
  "record.start": "Record",
  "record.stop": "Stop",
  "record.buffer": "Keep the last minute",
  "record.clip": "Clip",
  "record.share": "Share",
  "record.download": "Download",
  "record.discard": "Discard",
  "record.unsupported": "This browser cannot record the map.",
  "record.shareText": "Swarm, a free space strategy game. Join me:",
  "cine.blackHole": "Black hole",
  "cine.meteorite": "Meteorite",
  "cine.base": "Neutral base",
  "record.seconds": (_f: Fmt, n: number) => `${n} s`,
  "record.upcoming.row": (f: Fmt, probes: number, ms: number) => `${f.compact(probes)} probes, ${Math.ceil(ms / 1000)} s`,
  "record.elapsed": (_f: Fmt, s: number, total: number) => `${s} / ${total} s`,
  "focus.quickFocus": "Quick focus",
  "focus.section.bodies": "My bodies",
  "focus.section.movements": "Movements",
  "focus.bodies.empty": "Nothing here yet",
  "focus.movements.empty": "Nothing in flight",
  "focus.col.eta": "ETA",
  "focus.movement.attack": "Attacks",
  "focus.movement.move": "Movement",
  "focus.movement.support": "Support",
  "focus.movement.incomingSupport": "Incoming support",
  "focus.movement.incomingAttack": "Incoming attacks",
  // A comet has no Command Center presence, so it does not borrow `cc.subject.*` the way
  // planets, suns, black holes and bases do.
  "focus.tab.comet": "Meteorites",

  // ── Command Center ─────────────────────────────────────────────────────────────
  // The filter/action registry in commandCenter.ts is a table of wire ids and rules with
  // no prose left in it. Labels resolve from the id through these keys, which is what
  // makes catalogCoverage.test.ts able to prove every filter, action and operand has one:
  // adding a filter and forgetting its label is a failing test rather than a blank row.
  //
  // A filter whose wording differs by subject has one key per subject.
  // Subjects.
  "cc.subject.planet": "Planets",
  "cc.subject.sun": "Suns",
  "cc.subject.blackhole": "Black holes",
  "cc.subject.base": "Bases",

  // Filters. A per-subject object becomes one key per subject.
  "cc.filter.probes_gt.planet": "probes >",
  "cc.filter.probes_gt.sun": "super-probes >",
  "cc.filter.probes_gt.blackhole": "megaprobes >",
  "cc.filter.probes_gt.base": "super-probes >",
  "cc.filter.probes_gt.operand0": "more than",
  "cc.filter.probes_lt.planet": "probes <",
  "cc.filter.probes_lt.sun": "super-probes <",
  "cc.filter.probes_lt.blackhole": "megaprobes <",
  "cc.filter.probes_lt.base": "super-probes <",
  "cc.filter.probes_lt.operand0": "fewer than",
  "cc.filter.in_galaxy": "in galaxy",
  "cc.filter.in_galaxy.operand0": "galaxy",
  "cc.filter.within_radius": "within distance of a point",
  "cc.filter.within_radius.operand0": "centre x",
  "cc.filter.within_radius.operand1": "centre y",
  "cc.filter.within_radius.operand2": "distance",
  "cc.filter.within_radius.unit2": "grid units",
  "cc.filter.level_gt": "level >",
  "cc.filter.level_gt.operand0": "above",
  "cc.filter.level_lt": "level <",
  "cc.filter.level_lt.operand0": "below",
  "cc.filter.level_eq": "level =",
  "cc.filter.level_eq.operand0": "exactly",
  // Interpolated, not typed: the ceiling is a balance constant and the label has to
  // move when it does.
  "cc.filter.max_level": (_f: Fmt) => `at max level (${MAX_LEVEL})`,
  "cc.filter.not_max_level": "below max level",
  "cc.filter.can_upgrade": "can afford its upgrade",
  "cc.filter.has_upgrade_auto": "has auto-upgrade",
  "cc.filter.no_upgrade_auto": "has no auto-upgrade",
  "cc.filter.has_attack_auto.planet": "has probe automation",
  "cc.filter.has_attack_auto.sun": "has super-probe automation",
  "cc.filter.no_attack_auto.planet": "has no probe automation",
  "cc.filter.no_attack_auto.sun": "has no super-probe automation",
  "cc.filter.auto_targets_same_tier.planet": "automation aims at a planet",
  "cc.filter.auto_targets_same_tier.sun": "automation aims at a sun",
  "cc.filter.auto_targets_upper_tier.planet": "automation aims at a sun",
  "cc.filter.auto_targets_upper_tier.sun": "automation aims at the black hole",
  "cc.filter.auto_threshold_gt": "automation threshold >",
  "cc.filter.auto_threshold_gt.operand0": "above",
  "cc.filter.auto_threshold_lt": "automation threshold <",
  "cc.filter.auto_threshold_lt.operand0": "below",
  "cc.filter.no_automation": "idle (no automation at all)",
  "cc.filter.near_friendly_sun": "inside a friendly sun's or base's radius",
  "cc.filter.not_near_friendly_sun": "outside a friendly sun's or base's radius",
  "cc.filter.under_attack": "under attack",
  "cc.filter.planets_in_radius_gt": "your planets in radius >",
  "cc.filter.planets_in_radius_gt.operand0": "more than",
  "cc.filter.owner_mine": "yours",
  "cc.filter.owner_neutral": "unclaimed",
  "cc.filter.owner_hostile": "held by someone else",
  "cc.filter.collapse_ready": "ready to collapse",
  "cc.filter.sun_control_gte": "your sun control ≥",
  "cc.filter.sun_control_gte.operand0": "at least",
  "cc.filter.sun_control_gte.unit0": "%",
  "cc.filter.near_trigger": "near the event within",
  "cc.filter.near_trigger.operand0": "distance",

  // Actions.
  "cc.action.set_upgrade_auto": "Set auto-upgrade",
  "cc.action.clear_upgrade_auto": "Unset auto-upgrade",
  "cc.action.upgrade_once": "Upgrade one level",
  "cc.action.upgrade_max": "Upgrade as far as affordable",
  "cc.action.upgrade_base_once": "Upgrade one level",
  "cc.action.upgrade_base_max": "Upgrade as far as affordable",
  "cc.action.clear_attack_auto": "Remove probe automation",
  "cc.action.relay_nearest_sun": "Automate to nearest friendly sun",
  "cc.action.relay_nearest_sun.operand": "threshold",
  "cc.action.relay_picked_target": "Automate at the picked target",
  "cc.action.relay_picked_target.operand": "threshold",
  "cc.action.send_nearest_sun": "Send probes to nearest friendly sun",
  "cc.action.send_nearest_sun.operand": "share",
  "cc.action.send_nearest_sun.unit": "%",
  "cc.action.send_picked_target": "Send probes at the picked target",
  "cc.action.send_picked_target.operand": "share",
  "cc.action.send_picked_target.unit": "%",
  "cc.action.send_nearest_neutral_planet": "Send probes at nearest unclaimed planet",
  "cc.action.send_nearest_neutral_planet.operand": "share",
  "cc.action.send_nearest_neutral_planet.unit": "%",
  "cc.action.send_nearest_neutral_sun": "Send probes at nearest unclaimed sun",
  "cc.action.send_nearest_neutral_sun.operand": "share",
  "cc.action.send_nearest_neutral_sun.unit": "%",
  "cc.action.send_nearest_player_planet": "Send probes at nearest planet of the chosen player",
  "cc.action.send_nearest_player_planet.operand": "share",
  "cc.action.send_nearest_player_planet.unit": "%",
  "cc.action.relay_black_hole": "Automate to the galaxy black hole",
  "cc.action.relay_black_hole.operand": "threshold",
  "cc.action.relay_picked_sun": "Automate at the picked sun",
  "cc.action.relay_picked_sun.operand": "threshold",
  "cc.action.clear_relay": "Remove super-probe automation",
  "cc.action.send_black_hole": "Send super-probes to the galaxy black hole",
  "cc.action.send_black_hole.operand": "share",
  "cc.action.send_black_hole.unit": "%",
  "cc.action.send_picked_sun": "Send super-probes at the picked sun",
  "cc.action.send_picked_sun.operand": "share",
  "cc.action.send_picked_sun.unit": "%",
  "cc.action.send_nearest_neutral_sun_from_sun": "Send super-probes at nearest unclaimed sun",
  "cc.action.send_nearest_neutral_sun_from_sun.operand": "share",
  "cc.action.send_nearest_neutral_sun_from_sun.unit": "%",
  "cc.action.select_on_map": "Select on map",
  "cc.action.notify": "Notify me",
  "cc.action.notify.operand": "matches at least",
  "cc.action.send_trigger_target": "Send to the event's body",
  "cc.action.send_trigger_target.operand": "send",
  "cc.action.send_trigger_target.unit": "%",
  "cc.trigger.only": "Runs only on a trigger: save it and pick an event in the preset list.",
  "cc.trigger.planet_incoming": "Incoming at a planet",
  "cc.trigger.planet_attacked": "Planet attacked",
  "cc.trigger.planet_lost": "Planet lost",
  "cc.trigger.sun_incoming": "Incoming at a sun",
  "cc.trigger.sun_attacked": "Sun attacked",
  "cc.targetPlayer.label": "target player",
  "cc.targetPlayer.placeholder": "choose a player",

  // Command Center messages. Arguments naming a catalogue key are resolved before the
  // sentence is built, so a range complaint shows the operand's translated name.
  "cc.error.tooManyFilters": (f: Fmt, max: string) => `At most ${f.n(+max)} filters.`,
  "cc.error.unknownFilter": "Unknown filter.",
  "cc.error.filterWrongSubject": "A filter does not apply to this subject.",
  "cc.error.filterMissingValue": "A filter is missing a value.",
  "cc.error.filterNeedsNumber": (_f: Fmt, label: string) => `${label} needs a number.`,
  "cc.error.operandRange": (f: Fmt, label: string, min: string, max: string) =>
    `${label} must be between ${f.n(+min)} and ${f.n(+max)}.`,
  "cc.error.duplicateFilter": "That filter is already in the list.",
  "cc.error.contradictoryFilters": "Those two filters contradict each other.",
  "cc.error.requiresFilter": (_f: Fmt, label: string) => `Add "${label}" first.`,
  "cc.error.emptyRange": "No body can match that range.",
  "cc.error.unknownAction": "Unknown action.",
  "cc.error.actionWrongSubject": "That action does not apply to this subject.",
  "cc.error.pickSun": "Pick a sun on the map.",
  "cc.error.pickPlayer": "Choose a player.",
  "cc.error.pickTarget": "Pick a target on the map.",

  // Command Center panel chrome.
  "cc.section.filter": "Filter",
  "cc.section.action": "Action",
  "cc.selectOnMap": "Bodies",
  "cc.viewCentre": "View centre",
  "cc.readout.point": (f: Fmt, x: string, y: string) => `centred on ${f.n(+x)}, ${f.n(+y)}`,
  "cc.readout.galaxy": (f: Fmt, id: string) => `galaxy #${f.n(+id)}`,
  "cc.galaxyInView": "Galaxy in view",
  "cc.checkingWithServer": "Checking with the server…",
  "cc.pickOneBody": "Select exactly one planet or sun on the map first.",
  "cc.verifyToRent": "Verify your email to rent the Command Center.",
  "cc.chooseFilter": "Choose a filter",
  "cc.removeFilter": (_f: Fmt, label: string) => `Remove ${label}`,
  "cc.noFilters": (_f: Fmt, subject: string) => `No filters: every one of your ${subject}.`,
  "cc.selectedOnMap": (f: Fmt, n: string, subject: string) =>
    `${f.n(+n)} ${subject} selected on the map.`,
  "cc.running": (f: Fmt, action: string, n: string, subject: string) =>
    `Running "${action}" on ${f.n(+n)} ${subject}.`,
  "cc.confirmDetail": (f: Fmt, action: string, changed: string, matched: string, subject: string) =>
    `${action} — ${f.n(+changed)} of your ${f.n(+matched)} matched ${subject} will change.`,

  // CPU: the pool a command spends, and why Apply is off when it is.
  "cc.cpu.label": "CPU",
  "cc.cpu.pool": (f: Fmt, cpu: number, max: number) => `${f.n(cpu)} / ${f.n(max)}`,
  "cc.cpu.rate": (f: Fmt, perMin: number) => `+${f.n(perMin)}/min`,
  "cc.watch.cost": (f: Fmt, cpu: number) => `${f.n(cpu)} CPU per check`,
  "cc.cpu.cost": (f: Fmt, each: number, n: number, noun: string, total: number) =>
    `${f.n(each)} CPU each · ${f.n(n)} ${noun} · ${f.n(total)} CPU`,
  "cc.cpu.costHostile": (f: Fmt, n: number, noun: string, hostile: number, total: number) =>
    `${f.n(n)} ${noun} · ${f.n(hostile)} aimed at other players · ${f.n(total)} CPU`,
  "cc.cpu.short": (f: Fmt, needed: number, have: number) =>
    `Not enough CPU: ${f.n(needed)} needed, ${f.n(have)} available.`,
  "cc.cpu.ready": (f: Fmt, minutes: number) =>
    `Ready in ${f.n(minutes)} ${f.plural(minutes, "minute", "minutes")}.`,
  "cc.cpu.narrow": "A full pool cannot cover this many; narrow the filter or allow partial execution.",
  "cc.cpu.partial": (f: Fmt, fit: number, total: number, noun: string, needed: number, have: number) =>
    `Runs on ${f.n(fit)} of ${f.n(total)} ${noun}: ${f.n(needed)} CPU needed, ${f.n(have)} available.`,
  "cc.allowPartial": "Allow partial execution",
  "cc.rentToApply": "Rent the Command Center to apply a command.",
  "cc.boost.active": (f: Fmt, mult: number, ms: number) => `Regen x${f.n(mult)}, ${f.duration(ms)} left`,
  "cc.boost.buy": (f: Fmt, mult: number, hours: number, credits: number) =>
    `Regen x${f.n(mult)} for ${f.n(hours)} h · ${f.n(credits)} credits`,
  "cc.boost.extend": (f: Fmt, hours: number, credits: number) => `Extend ${f.n(hours)} h · ${f.n(credits)} credits`,
  "cc.boost.buyDetail": (f: Fmt, mult: number, hours: number, credits: number) =>
    `${f.n(credits)} credits for ${f.n(hours)} hours of CPU regen at x${f.n(mult)}. The pool size stays the same.`,
  "cc.boost.extendDetail": (f: Fmt, hours: number, credits: number) =>
    `${f.n(credits)} credits adds ${f.n(hours)} hours to the running boost.`,

  // Saved queries.
  "cc.preset.section": "Presets",
  "cc.preset.name": "Preset name",
  "cc.preset.save": "Save",
  "cc.preset.saved": (_f: Fmt, name: string) => `Saved as "${name}".`,
  "cc.preset.saveFailed": (_f: Fmt, name: string) => `Could not save "${name}".`,
  "cc.preset.delete": (_f: Fmt, name: string) => `Delete ${name}`,
  "cc.preset.full": (f: Fmt, max: number) =>
    `${f.n(max)} presets saved. Delete one, or save over a name you already have.`,
  "cc.preset.every": (f: Fmt, minutes: number) => `Every ${f.n(minutes)} min`,
  "cc.preset.nextRun": (f: Fmt, ms: number) => `next in ${f.duration(ms)}`,
  "cc.preset.minutesUnit": "min",
  "cc.preset.schedule": "Schedule",
  "cc.preset.scheduleFor": (_f: Fmt, name: string) => `Schedule ${name}`,
  "cc.preset.scheduleMinutes": (_f: Fmt, name: string) => `Minutes between runs of ${name}`,
  "cc.preset.stop": "Stop",
  "cc.preset.stopFor": (_f: Fmt, name: string) => `Stop the schedule of ${name}`,
  "cc.preset.scheduleFailed": (_f: Fmt, name: string) => `Could not schedule "${name}".`,
  "cc.preset.status.watched": (f: Fmt, n: number, at: number) =>
    `Last check ${f.ago(at)}: ${f.n(n)} matched.`,
  "cc.preset.status.watchedMet": (f: Fmt, n: number, at: number) =>
    `Last check ${f.ago(at)}: ${f.n(n)} or more matched.`,
  "cc.preset.watch.email": "Also email me",
  "cc.preset.watch.emailFailed": (_f: Fmt, name: string) => `Could not change email for "${name}".`,
  "cc.preset.watch.alerted": (f: Fmt, at: number) => `Last alert ${f.ago(at)}.`,
  "cc.preset.watch.quiet": (f: Fmt, at: number, ms: number) =>
    `Last alert ${f.ago(at)}. Silent for another ${f.duration(ms)}.`,
  "cc.preset.status.noTarget": (f: Fmt, at: number) =>
    `Last run ${f.ago(at)}: skipped, the body the event happened at is gone.`,
  "cc.preset.runsFor": (_f: Fmt, name: string) => `When ${name} runs`,
  "cc.preset.runs.timer": "On a timer",
  "cc.preset.trigger.quiet": (f: Fmt, ms: number) => `ignores events for ${f.duration(ms)}`,
  "cc.preset.triggerFailed": (_f: Fmt, name: string) => `Could not change when "${name}" runs.`,
  "cc.preset.status.ran": (f: Fmt, changed: number, at: number) =>
    `Last run ${f.ago(at)}: ${f.n(changed)} changed.`,
  "cc.preset.status.partial": (f: Fmt, changed: number, at: number) =>
    `Last run ${f.ago(at)}: ${f.n(changed)} changed, stopped when CPU ran out. The next run continues from there.`,
  "cc.preset.partialMarker": "partial",
  "cc.preset.status.noCpu": (f: Fmt, at: number) => `Last run ${f.ago(at)}: skipped, not enough CPU.`,
  "cc.preset.status.rentLapsed": (f: Fmt, at: number) =>
    `Last run ${f.ago(at)}: skipped, the subscription has lapsed. Runs resume once it is renewed.`,
  "cc.preset.status.busy": (f: Fmt, at: number) =>
    `Last run ${f.ago(at)}: skipped, the previous run was still going.`,
  "cc.preset.status.invalid": (f: Fmt, at: number) =>
    `Schedule stopped ${f.ago(at)}: this query can no longer run.`,

  // The match list, and the readout beside the map-picked target.
  "cc.matchesCount": (f: Fmt, total: number) => `Matches (${f.n(total)})`,
  "cc.col.id": "ID",
  "cc.col.level": "Level",
  "cc.col.probes": "Garrison",
  "cc.sortBy": (_f: Fmt, column: string) => `Sort by ${column}`,
  "cc.noTarget": "no target",
  "cc.targetPlanet": (f: Fmt, id: number) => `planet #${f.n(id)}`,
  "cc.targetSun": (f: Fmt, id: number) => `sun #${f.n(id)}`,

  // ── Panels: leaderboard, player, chat, quests, tech ────────────────────────────
  "panel.leaderboard": "Leaderboard",
  "panel.player": "Player",
  "panel.tech": "Tech upgrades",
  "ranks.tabPlayers": "Players",
  "ranks.tabClans": "Clans",
  "ranks.player": "Player",
  "ranks.clan": "Clan",
  "ranks.energy": "Energy",
  "ranks.members": "Members",
  "ranks.noPlayers": "No players yet",
  "ranks.noClans": "No clans yet",
  "player.guest": "Guest",

  "chat.empty": "No messages yet",
  "chat.placeholderClan": "Message your clan…",
  "chat.placeholderGlobal": "Type a message…",

  // ── Patch notes ─────────────────────────────────────────────────────────────
  "patchNotes.heading": "Patch Notes",
  "patchNotes.readAll": "See all patch notes",

  // ── Load-time tips ─────────────────────────────────────────────────────────────
  // One of these is drawn at random on each load. The registry in tips.ts decides which
  // apply and feeds each body its figures; nothing here restates a balance number.
  "tips.heading": "Tip",
  "tips.next": "Next tip",
  "tips.dontShow": "Don't show again",
  "tips.sendModifiers.title": "Send Without the Dial",
  "tips.sendModifiers.body":
    "Hold a digit while dragging to skip the ring: 1 to 9 send 10% to 90% of the garrison, 0 sends all of it. Hold C to send exactly enough to take the target.",
  "tips.automation.title": "Standing Orders",
  "tips.automation.body":
    "Hold SPACE while dragging to set an automation instead of launching once. The source then attacks that target on its own whenever it is above the threshold.",
  "tips.boxSelect.title": "Select Several Planets",
  "tips.boxSelect.body":
    "B toggles box select, and a box drawn in that mode replaces your selection unless you hold Shift. Ctrl or Cmd and drag draws one without turning the mode on, and always adds.",
  "tips.pan.title": "Moving the Camera",
  "tips.pan.body":
    "WASD or the arrow keys pan. Scroll to zoom, or use + and -. During a launch drag, holding the pointer at the edge of the screen pans too.",
  "tips.touch.title": "Touch Controls",
  "tips.touch.body": "Tap a body for its menu, and hold a finger on it for its menu or its owner's card even with something selected. Drag from your planet or sun to a target, then press Send on the dial; drag off the ring to take an aim back. With a selection, tapping your own bodies adds or removes them. Box and Box+ draw a selection box; two fingers pinch to zoom.",
  "tips.install.title": "Install as an App",
  "tips.install.body":
    "Add SWARM to your home screen. It opens full screen, with no browser chrome in the way.",
  "tips.invite.title": "Invite Friends for Credits",
  "tips.invite.body": (f: Fmt, reward: number, energy: number) =>
    `The Customize panel holds your invite link. You get ${f.n(reward)} credits when somebody who follows it reaches ${f.n(energy)} total energy, and there is no limit on how many invites you are paid for.`,
  "tips.borderToll.title": "Pick Your Border Crossings",
  "tips.borderToll.body": (f: Fmt, graceDays: number, decayPerDay: number, openDays: number) =>
    `A galaxy that shelters new players is unreachable for its first ${f.n(graceDays)} days. After that the toll falls ${f.n(decayPerDay)}% a day, reaching 0 by day ${f.n(openDays)}. One galaxy always has no border at all.`,
  "tips.instability.title": "Galaxies Do Not Last",
  "tips.instability.body": (f: Fmt, instabilityDays: number, startRate: number) =>
    `A galaxy's black hole turns unstable at ${f.n(instabilityDays)} days old and starts eating its own garrison, ${f.n(startRate)} megaprobe the first day and twice as much every day after. Let it reach 0 and the galaxy collapses, paying nobody.`,
  "tips.collapse.title": "Collapsing a Galaxy",
  "tips.collapse.body": (f: Fmt, megaprobes: number) =>
    `Collapsing a black hole needs ${f.n(megaprobes)} megaprobes garrisoned and every sun in the galaxy held by you or a clan ally. It permanently adds 1 energy per minute to every sun you own, anywhere, and every clanmate holding a sun in the galaxy gains that too.`,

  "quest.heading": "Quests",
  "quest.show": "Show quests",
  "quest.hide": "Hide quests",
  "quest.conquerPlanet.title": "Conquer a Planet",
  "quest.conquerPlanet.body": "Drag from your planet onto the marked planet and release. A ring appears: drag its handle to pick how many probes to send, then press Send or Enter. (Shortcut: hold 0 while dragging to send everything.)",
  "quest.conquerPlanet.bodyTouch":
    "Drag from your planet onto a target planet and lift your finger. A ring appears: turn it to pick how many probes to send, then press Send. Or tap your planet, choose Send, and tap the target.",
  "quest.expand.title": "Expand",
  "quest.expand.body": (f: Fmt, count: number) =>
    `Take more neutral planets until you own ${f.n(count)}. The number on a planet is its garrison, and any swarm larger than that takes it.`,
  "quest.gather.title": "Gather Probes",
  "quest.gather.body":
    "Drag from one of your planets onto another of yours, and the probes join its garrison. Every planet you own produces probes, so gathering them on one planet is the quick way to afford an upgrade.",
  "quest.gather.bodyTouch":
    "Drag from one of your planets onto another of yours and press Send, or tap a planet, choose Send and tap the other. The probes join its garrison, which is the quick way to afford an upgrade.",
  "quest.upgradePlanet.title": "Upgrade a Planet",
  "quest.upgradePlanet.body": (f: Fmt, cost: number) =>
    `Gather ${f.n(cost)} probes on one planet, then click or tap it and pick Upgrade in its menu. A planet that can afford an upgrade pulses. Higher levels produce faster.`,
  "quest.conquerSun.title": "Conquer a Sun",
  "quest.conquerSun.body": (f: Fmt, cost: number) =>
    `Drag from one of your planets onto a sun. On arrival every ${f.n(cost)} probes become 1 super-probe and the rest is lost. The number on a sun is how many super-probes defend it, and you need more than that.`,
  "quest.skip": "Skip tutorial",
  "quest.skipTitle": "Skip the tutorial?",
  "quest.skipDetail": (_f: Fmt, amount: string) =>
    `All quests are marked as done and their remaining rewards, ${amount}, are not paid. Clan, Tech, Command Center and Customize appear right away.`,
  "quest.skipConfirm": "Skip tutorial",
  "quest.toast.complete": (_f: Fmt, title: string) => `Quest complete: ${title}`,
  "quest.toast.unlocked": (_f: Fmt, names: string) => `Unlocked: ${names}.`,

  // Tech upgrade names and what each level buys. The multipliers are computed from the
  // level, so the sentence takes the already-formatted figure.
  "tech.velocity": "Velocity",
  "tech.construction": "Construction",
  "tech.defense": "Defense",
  "tech.toughness": "Toughness",
  "tech.conversion": "Conversion",
  "tech.assault": "Assault",
  "tech.salvage": "Salvage",
  "tech.navigation": "Navigation",
  "tech.terraforming": "Terraforming",
  "tech.velocity.desc": (_f: Fmt, x: string) => `${x}x swarm speed`,
  "tech.construction.desc": (_f: Fmt, x: string) => `${x}x production rate`,
  "tech.defense.desc": (_f: Fmt, x: string) => `${x}x planet defense`,
  "tech.toughness.desc": (_f: Fmt, pct: string) => `recover ${pct}% of losses`,
  "tech.conversion.desc": (_f: Fmt, pct: string) => `super-probes ${pct}% cheaper`,
  "tech.assault.desc": (_f: Fmt, x: string) => `${x}x attack`,
  "tech.salvage.desc": (_f: Fmt, pct: string) => `recover ${pct}% of attack losses`,
  "tech.navigation.desc": (_f: Fmt, pct: string) => `${pct}% less lost crossing galaxies`,
  "tech.terraforming.desc": (_f: Fmt, pct: string) => `planet levels ${pct}% cheaper`,
  "tech.refining": "Refining",
  "tech.bombard": "Bombard",
  "tech.ramparts": "Ramparts",
  "tech.express": "Express",
  "tech.habitat": "Habitat",
  "tech.siphon": "Siphon",
  "tech.staging": "Staging",
  "tech.breach": "Breach",
  "tech.bunker": "Bunker",
  "tech.shield": "Shield",
  "tech.accelerator": "Accelerator",
  "tech.interdictor": "Interdictor",
  "tech.refining.desc": (_f: Fmt, x: string) => `${x}x energy paid by your bases`,
  "tech.bombard.desc": (_f: Fmt, x: string) => `${x}x attack of swarms from your bases`,
  "tech.ramparts.desc": (_f: Fmt, x: string) => `${x}x defense of your base garrisons`,
  "tech.express.desc": (_f: Fmt, x: string) => `${x}x speed of swarms from your bases`,
  "tech.habitat.desc": (_f: Fmt, x: string) => `${x}x production of your planets in base radius`,
  "tech.siphon.desc": (_f: Fmt, x: string) => `enemy planets in base radius produce at ${x}`,
  "tech.staging.desc": (_f: Fmt, x: string) => `${x}x attack of your swarms launched in base radius`,
  "tech.breach.desc": (_f: Fmt, x: string) => `enemy garrisons in base radius defend at ${x}`,
  "tech.bunker.desc": (_f: Fmt, x: string) => `${x}x defense of your planets in base radius`,
  "tech.shield.desc": (_f: Fmt, x: string) => `enemy swarms landing in base radius attack at ${x}`,
  "tech.accelerator.desc": (_f: Fmt, x: string) => `${x}x speed of your swarms launched in base radius`,
  "tech.interdictor.desc": (_f: Fmt, x: string) => `enemy swarms aimed into base radius fly at ${x} speed`,
  "tech.requires": (f: Fmt, name: string, level: number) => `Needs ${name} ${f.n(level)}`,
  "tech.resetAll": "Reset all upgrades",

  "common.confirm": "Confirm",
  "common.ok": "OK",
  /** A save in progress, e.g. the username field's confirm button while it is submitting. */
  "common.saving": "Saving…",
  "install.label": "Install",
  "install.title": "Install app",
  "install.cta": "Install SWARM",

  // ── Install prompt (mobile, load-time popup) ───────────────────────────────────
  "installPrompt.title": "Install SWARM",
  "installPrompt.body":
    "Add SWARM to your home screen. It opens full screen, with no browser address bar.",
  "installPrompt.install": "Install",

  // ── Clan panel ─────────────────────────────────────────────────────────────────
  "panel.clan": "Clan",
  "clan.notInAClan": "You are not in a clan.",
  "clan.energyNote":
    "Energy, tech and prestige are never shared and stay on your own account.",
  "clan.verifyToJoin": "Verify your email to found or join a clan.",
  "clan.namePlaceholder": "Clan name",
  "clan.usernamePlaceholder": "Username",
  "clan.unknownClan": "Unknown Clan",
  "clan.unknownPlayer": "Unknown",
  "clan.roleOwner": "Owner",
  "clan.roleLeader": "Leader",
  "clan.promote": "Promote",
  "clan.demote": "Demote",
  "clan.promoteToLeader": "Promote to leader",
  "clan.demoteToMember": "Demote to member",
  "clan.error.emptyName": "Name cannot be empty",
  "clan.error.playerNotFound": "Player not found",
  "clan.error.playerNotVerified": "That player has not verified their email",

  // ── Account ────────────────────────────────────────────────────────────────────
  "panel.account": "Account",
  "user.guest": "Guest",
  "user.usernamePlaceholder": "username",
  "user.editUsername": "Edit username",
  "user.verified": "Verified",
  "user.linkEmail": "Link email",
  "user.changeEmail": "Change email",
  "user.error.usernameLength": (f: Fmt, max: number) => `Username must be 1-${f.n(max)} characters`,
  "user.error.usernameTaken": "That username is already taken",
  "user.error.usernameFailed": "Could not save the username. Try again.",

  // ── Email verification ─────────────────────────────────────────────────────────
  "verify.sending": "Sending…",
  "verify.sendCode": "Send code",
  /** Names the address, so a mistyped one is visible rather than a code that never comes. */
  "verify.codeSentTo": (_f: Fmt, email: string) =>
    `Code sent to ${email}. Enter the 6-digit code.`,
  "verify.codePlaceholder": "000000",
  "verify.verifying": "Verifying…",
  "verify.verify": "Verify",
  "verify.error.sendFailed": "Failed to send email",
  "verify.error.failed": "Verification failed",
  "verify.error.badEmail": "Enter a valid email",
  "verify.error.badCode": "Enter the 6-digit code",
  // Codes the verification endpoints answer with. Only these two endpoints are ever
  // rendered to a player; the rest of the API's errors are read by developers.
  "api.verify.invalidEmail": "Invalid email",
  "api.verify.authRequired": "Authentication token required",
  "api.verify.sendFailed": "Failed to send verification email",
  "api.verify.invalidCode": "Invalid code",
  "api.verify.noPending": "No pending verification. Request a new code.",
  "api.verify.expired": "Code expired. Request a new code.",
  "api.verify.tooManyAttempts": "Too many attempts. Request a new code.",
  "api.verify.unavailable": "Service unavailable. Try again later.",
  "api.verify.failed": "Verification failed",
  "api.verify.emailTaken": "That email already belongs to another account.",

  // ── Transactional email ────────────────────────────────────────────────────────
  // Sent from Node, with no browser in scope: the language comes from the locale stored
  // on the player row (new-galaxy) or posted with the request (verification).
  "email.newGalaxy.subject": "SWARM - A new galaxy has spawned!",
  "email.newGalaxy.lead": "A <strong>new galaxy</strong> has just spawned.",
  "email.newGalaxy.body": "Be among the first to stake a claim before it fills up.",
  "email.newGalaxy.cta": "Jump back in and claim your territory!",
  "email.watch.subject": (_f: Fmt, name: string) => `SWARM - Watch ${name}`,
  "email.watch.cta": "Open the game",
  "email.watch.off": "Stop emails for this watch",
  "email.unsubscribe": "Unsubscribe from notifications",
  "email.verify.subject": "Your SWARM verification code",
  "email.verify.lead": "Enter this code to verify your email:",
  "email.verify.expires": (f: Fmt, minutes: number) => `This code expires in ${minutes} ${f.plural(minutes, "minute", "minutes")}.`,

  // ── Cosmetics and the store ────────────────────────────────────────────────────
  "panel.cosmetics": "Customize",
  "skins.commandCenter": "Command Center",
  "skins.rent": "Rent",
  "skins.renew": "Renew",
  "skins.colour": "Colour",
  "skins.colourHue": "Colour hue",
  "skins.applyColour": "Apply colour",
  "skins.skins": "Skins",
  "skins.particleEffects": "Particle effects",
  "skins.emotes": "Emotes",
  "skins.emoteFree": "Free",
  "skins.emoteOwned": "Owned",
  "skins.emotesNote": (f: Fmt, minutes: number) => `Choose Emote in the ring of any body you own. Everyone sees it for ${f.n(minutes)} minutes.`,
  "skins.equip": "Equip",
  "skins.equipped": "Equipped",
  "skins.copy": "Copy",
  "skins.copied": "Copied",
  "skins.noInvites": "No invites yet.",
  "skins.generatingLink": "Generating your link…",

  // ── Radial menus ───────────────────────────────────────────────────────────────
  // Short by necessity: these sit on a small arc around the body they act on.
  "radial.close": "Close",
  "radial.cancel": "Cancel",
  "radial.upgrade": "Upgrade",
  "radial.build": "Build",
  "radial.mark": "Mark",
  "radial.owner": "Owner",
  "radial.abandon": "Abandon",
  "radial.auto": "Auto",
  "radial.select": "Select",
  "radial.selected": "Selected",
  "radial.collapse": "Collapse",
  /** Third detail line on the Collapse button once the black hole has turned unstable. */
  "radial.unstableIn": (_f: Fmt, duration: string) => `unstable, ${duration} left`,
  /** Fourth line: the next debit, and how long until it lands. */
  "radial.unstableBite": (f: Fmt, count: number, duration: string) =>
    `eats ${f.n(count)} ${f.plural(count, "megaprobe", "megaprobes")} in ${duration}`,
  /** Fifth line: what the coming day costs, which is what feeding it has to match. */
  "radial.unstableHold": (f: Fmt, perDay: number) => `${f.n(perDay)} a day to hold`,
  "radial.blackHole": "Black hole",
  "radial.intergalactic": "INTERGALACTIC",
  "radial.someIntergalactic": "SOME SOURCES INTERGALACTIC",
  "radial.unreachable": "UNREACHABLE",
  /** Second line of the dial's border warning: what this particular border costs. */
  "radial.lostInTransit": (f: Fmt, pct: number) => `${f.n(pct)}% lost in transit`,
  "radial.unreachableDetail": "that galaxy is still within its grace period",
  /** Keyed `rim.` rather than `radial.` so LENGTH_LIMITS actually checks it: the budget
   *  is keyed on the prefix, and the older `radial.*` labels predate the check. */
  "rim.give": "Give",
  "rim.rename": "Rename",
  "rim.emote": "Emote",
  "rim.emoteShield": "Shield",
  "rim.emoteSwords": "Swords",
  "rim.emoteAngry": "Angry",
  "rim.emoteLaughing": "Laugh",
  "rim.emoteQuestion": "Unsure",
  "rim.emoteExclamation": "Alert",
  "rim.emoteSkull": "Skull",
  "rim.emoteBrain": "Brain",
  "rim.emoteBomb": "Bomb",
  // The two words the send dial's exact-send detent can carry: enough to capture the target,
  // or enough to buy a planet of your own its next level. The detent is labelled with one of
  // them and the readout names it again while the dial sits on it. Keep both short: they are
  // drawn just outside the ring.
  "radial.takesIt": "takes it",
  "radial.levelsUp": "levels up",
  /** Under the dial's handle when no source can field one conversion unit, next to
   *  the em-dash that replaces the usual arriving-count readout. */
  "radial.needAtLeast": (f: Fmt, n: number) => `need ≥${f.n(n)}`,
  /** Under the dial's handle at a percentage that would land nothing. */
  "radial.nothingArrives": "nothing arrives",
  /** The Auto button's label while the threshold dial is open, in place of "Auto":
   *  releasing here sets the threshold rather than toggling automation on or off. */
  "radial.set": "Set",
  /** A planet's Upgrade caption: probes held over probes the next level costs. */
  "radial.upgradeCost": (f: Fmt, held: number, cost: number) => `${f.n(held)} / ${f.n(cost)} probes`,
  /** The Collapse button's first detail line: megaprobes held over the threshold. */
  "radial.collapseCost": (f: Fmt, megaprobes: number, threshold: number) =>
    `${f.n(megaprobes)} / ${f.n(threshold)} megaprobes`,
  /** Stands in for the sun-control line while the galaxy's suns are still arriving. */
  "radial.countingSuns": "counting this galaxy's suns",
  /** Leads the Collapse button's detail lines on a black hole someone else owns. */
  "radial.collapseNeedsOwner": "only the owner can collapse",
  /** The Collapse button's second detail line: friendly suns over the suns required. */
  "radial.sunControl": (f: Fmt, friendly: number, required: number) =>
    `${f.n(friendly)} / ${f.n(required)} suns`,

  // ── Entry screen ───────────────────────────────────────────────────────────────
  "landing.play": "PLAY",
  "landing.retry": "RETRY",
  // The connect steps, named under the spinner on the entry splash. One line each, read
  // for about a second before the next one replaces it.
  "landing.statusConnecting": "Connecting to the server…",
  "landing.statusAccount": "Checking your account…",
  "landing.statusGalaxy": "Loading the galaxy…",
  "landing.statusEntering": "Entering the galaxy…",

  // ── Canvas: map modes and drag readout ─────────────────────────────────────────
  // Rim labels on the map-mode buttons, so the same nine-character budget applies.

  // The readout that follows the cursor mid-drag. Whole lines, not fragments: word
  // order is a translator's to choose, and these are assembled from a count, a unit and
  // a verb that different languages put in different places.
  "drag.auto": "AUTO",
  "drag.firesAt": (f: Fmt, threshold: number, unit: string) =>
    `fires at ${f.n(threshold)} ${unit}`,
  "drag.releaseOnTarget": "release on a target",
  "drag.percentOfUnits": (f: Fmt, pct: number, count: number, unit: string) =>
    `${f.n(pct)}% · ${f.n(count)} ${unit}`,
  "drag.unitsAvailable": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} available`,
  "drag.arrivesAs": (f: Fmt, count: number, unit: string) => `arrives as ${f.n(count)} ${unit}`,
  "drag.upTo": (f: Fmt, count: number, unit: string) => `up to ${f.n(count)} ${unit}`,
  /** Held C: the exact payload that takes the target, which is what will be sent. */
  "drag.takesWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · takes it`,
  /** Held C on a friendly planet: the exact payload that buys it its next level. */
  "drag.levelsUpWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · levels it up`,
  /** Held G on a planet of yours under attack: the payload that holds it. */
  "drag.holdsWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · holds it`,
  "drag.intergalactic": (f: Fmt, pct: number) => `INTERGALACTIC - ${f.n(pct)}% lost in transit`,
  "drag.unreachable": "UNREACHABLE - still within its grace period",
  "drag.legend": "hold 0-9 to send that %, C to take it or level it up, G to hold it, SPACE to automate",
  /** The same job as `drag.legend` on a touchscreen, where no key can be held: it names
   *  what the dial offers instead, since its exact-send mark and the Auto control are
   *  otherwise only found by dragging across them. */
  "drag.legendTouch": "release to pick how many; the dial marks the send that takes it or levels it up, and has Auto",
  /** Multi-source preview: how many sources are in range, and the travel time spread. */
  "drag.sourcesInRange": (f: Fmt, eligible: number, total: number, noun: string, time: string) =>
    `${f.n(eligible)} of ${f.n(total)} ${noun}${time ? ` · ${time}` : ""}`,

  // ── Canvas: toasts and flashes ─────────────────────────────────────────────────
  "toast.autoRelayAt": (f: Fmt, threshold: number) =>
    `Auto-relay set at ${f.n(threshold)} super-probes.`,
  "toast.autoAttackAt": (f: Fmt, threshold: number) =>
    `Auto-attack set at ${f.n(threshold)} probes.`,
  "toast.autoAttackCleared": (f: Fmt, count: number, noun: string) =>
    `Auto-attack cleared on ${f.n(count)} ${noun}.`,
  "toast.autoAttackSetAt": (f: Fmt, count: number, noun: string, threshold: number, unit: string) =>
    `Auto-attack set on ${f.n(count)} ${noun} at ${f.n(threshold)} ${unit}.`,
  "toast.rateLimited": (f: Fmt, seconds: number) =>
    `Too many actions at once. Actions resume in ${f.n(seconds)}s.`,
  "toast.smallSwarmsHeld": (f: Fmt, count: number, perSecond: number) =>
    `${f.n(count)} small swarms held back: the small-swarm allowance is used up. It refills by ${f.n(perSecond)} a second.`,
  "toast.autoUpgradeSet": (f: Fmt, count: number, noun: string) =>
    `Auto-upgrade set on ${f.n(count)} ${noun}.`,
  "toast.autoUpgradeCleared": (f: Fmt, count: number, noun: string) =>
    `Auto-upgrade cleared on ${f.n(count)} ${noun}.`,
  "toast.gave": (f: Fmt, count: number, noun: string, name: string) =>
    `Gave ${f.n(count)} ${noun} to ${name}.`,

  // ── Giving a body to a clanmate ────────────────────────────────────────────────
  "give.pickTitle": "Give to",
  "give.noClanmates": "You are the only member of your clan.",
  "give.confirmTitle": "Give to a clanmate",
  "give.confirmDetail": (f: Fmt, count: number, noun: string, name: string) =>
    `Hand ${f.n(count)} ${noun} to ${name}. Probes and levels carry over. Any automation on them is cleared, and only ${name} can give them back.`,
  "give.confirm": "Give",
  "rename.title": "Name this body",
  "rename.placeholder": "name",
  "rename.hint": (f: Fmt, max: number) =>
    `Up to ${f.n(max)} characters. Names are unique. Leave it empty to remove the name.`,
  "rename.error.length": (f: Fmt, max: number) => `A name can have at most ${f.n(max)} characters`,
  "rename.error.taken": "That name is already taken",
  "rename.error.verify": "Verify your email to name bodies",
  "rename.error.failed": "Could not save the name. Try again.",

  "flash.belowMegaprobeFloor": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% is under the ${f.n(floor)} super-probes one megaprobe costs from here.`,
  "flash.belowSuperProbeFloor": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% is under the ${f.n(floor)} probes one super-probe costs from here.`,
  "flash.belowBorderSuperProbes": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% is under the ${f.n(floor)} super-probes that survive the border.`,
  "flash.belowBorderProbes": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% is under the ${f.n(floor)} probes that survive the border.`,
  "flash.unreachableGalaxy": "That galaxy is still within its grace period. Its border destroys everything you send.",
  /** Held C against a garrison this source cannot out-number. Also used as the drag
   *  readout's line, so the release refuses with the wording the preview already showed. */
  "flash.cannotTake": (f: Fmt, count: number, unit: string) =>
    `needs ${f.n(count)} ${unit} to take it`,
  /** Held C on a friendly planet this source cannot fund a level for. Doubles as the
   *  drag readout line, so the release refuses with the wording the preview showed. */
  "flash.cannotLevelUp": (f: Fmt, count: number, unit: string) =>
    `needs ${f.n(count)} ${unit} for its next level`,
  /** Held G on a planet of yours this source cannot send enough to hold. */
  "flash.cannotDefend": (f: Fmt, count: number, unit: string) =>
    `needs ${f.n(count)} ${unit} to hold it`,
  /** Held G where no send is needed, none can land in time, or Auto-upgrade would spend it. */
  "flash.defendNothing": "no hostile swarm is on its way",
  "flash.defendHolds": "holds without help",
  "flash.defendTooLate": "falls before this swarm lands",
  "flash.defendAutomated": "Auto-upgrade spends what lands; turn it off to defend",
  "flash.defendRelay": "this planet's relay sends out what lands; turn it off to defend",
  /** A defend send that only holds if the launch is stamped in time. */
  "flash.defendClose": "close: a launch delayed by a second or two may land after the attack",
  "flash.sunSwarmsTargets": "Sun swarms only reach suns and black holes.",
  "flash.planetsCannotReachBlackHole": "Planets cannot reach a black hole. Send from a sun.",

  // ── Canvas: selection toolbar ──────────────────────────────────────────────────
  "rim.noAuto": "NoAuto",
  "rim.clear": "Clear",
  "select.clearSelection": "Clear selection",
  "select.upgrade": "Upgrade level of selected planets (only those that can afford it)",
  "select.enableAutoUpgrade": "Enable auto-upgrade on selected planets",
  "select.disableAutoUpgrade": "Disable auto-upgrade on selected planets",
  "select.removeAutoAttacks": "Remove auto attacks from the selection",
  "select.give": "Give the selected bodies to a clanmate",

  // ── Second extraction pass ─────────────────────────────────────────────────────
  // Everything below was missed the first time round, and every one of them is a whole
  // sentence or a button that a runtime leak test only sees if it happens to open that
  // panel in that state. noHardcodedText.test.ts scans the source instead, so the next
  // one fails a build rather than reaching a reader.

  // Clan panel.
  "clan.create": "Create clan",
  "clan.disband": "Disband clan",
  "clan.leave": "Leave clan",
  "clan.kick": "Kick",
  "clan.invite": "Invite",
  "clan.join": "Join",
  "clan.decline": "Decline",
  "clan.pendingInvites": "Pending invites",
  "clan.invitePlayer": "Invite player",
  "clan.badgeOwner": "OWNER",
  "clan.badgeLeader": "LEADER",
  "clan.members": "Members",
  "clan.chat": "Clan chat",

  // Player card.
  "player.focusOnMap": "Focus on map",
  "player.clanMember": "Clan member",
  "player.kickFromClan": "Kick from clan",
  "player.inviteToClan": "Invite to clan",
  "player.cancelInvite": "Cancel invite",
  /** The player card's stat lines: bare counts, no other context on the card names them. */
  "player.planetsCount": (f: Fmt, n: number) => `Planets: ${f.n(n)}`,
  "player.galaxiesCollapsed": (f: Fmt, n: number) => `Galaxies collapsed: ${f.n(n)}`,
  /** The energy-per-sun rate a further collapse would push higher, next to the count above. */
  "player.energyPerSunPerMin": (f: Fmt, rate: number) => `${f.n(rate)} energy/sun/min`,
  /** `null` when the inviting clan's name has not loaded yet. */
  "player.invitedYouToJoin": (_f: Fmt, clanName: string | null) =>
    `Invited you to join ${clanName ?? "their clan"}`,

  // Account panel.
  "user.guestWarning":
    "Guest accounts are not permanent. You may lose access after a while. Link an email to keep your account.",
  "user.mailOnNewGalaxy": "Receive mail when a new galaxy spawns",
  "user.showTips": "Show a tip when the game loads",
  "user.colourVision": "Colour vision",
  "user.relationColours": "Colour the map by relation",
  "rim.incoming": "Incoming",
  "rim.idle": "Idle",
  "map.incomingHelp": (_f: Fmt, eta: string) => `Show the next body under attack. The first lands in ${eta}`,
  "map.idleHelp": "Show the next planet with nothing to do",
  "user.colourVision.default": "Default",
  "user.colourVision.protanDeutan": "Protanopia / Deuteranopia (red-green)",
  "user.colourVision.tritan": "Tritanopia (blue-yellow)",
  "user.colourVision.highContrast": "High contrast",
  "user.logOut": "Log out",
  "user.logOutGuestWarning":
    "Logging out abandons this guest account. There is no way back into it without an email, and playing on this device again needs an account.",
  "user.restart": "Restart",
  "user.confirmRestart": "Confirm restart",
  "user.restartWarning": "This will eliminate you and restart you on a fresh planet.",
  "user.restarting": "Restarting…",
  "user.restartFailed": "Restart failed. Try again.",
  "outOfPlanets.title": "No planets left",
  "outOfPlanets.detail":
    "You hold no planets, suns, black holes, bases or meteorites. Restart puts you on a fresh home planet and keeps your username, colour, credits, tech and prestige.",

  // Entry screen.
  "landing.tagline": "Free online space strategy MMO — conquer the galaxy in your browser",
  "landing.connectFailed": "Connection failed. Server may be down.",
  "landing.generatingWorld": "Generating your world…",
  "attest.checking": "Checking your browser…",
  "attest.challenge": "Confirm you are human to keep playing.",
  "attest.required": "This needs a quick browser check. Try again.",
  "attest.blocked": "The browser check is not completing, so your actions are being refused. If you use a script blocker, allow challenges.cloudflare.com and reload.",
  "api.attest.unavailable": "Browser check unavailable. Try again later.",
  "api.attest.rejected": "Browser check rejected.",
  "landing.login": "Login",
  "landing.skipAsGuest": "Play as guest instead",
  "landing.guestFailed": "Could not start a guest session.",
  "landing.spawnTimedOut": "The server did not answer. Try again.",
  "landing.guestNeedsAccount": "This browser blocks the device check that guest play needs. Create an account with your email to play.",
  "landing.guestDeviceTaken": "This device already has a guest account. Create an account with your email to play.",
  "landing.guestNetworkLimit": "This network has created too many guest accounts today. Create an account with your email to play.",
  "landing.worldGenerating": "The world is still being generated. Please try again in a moment.",
  "landing.navHome": "Home",
  "landing.navHowToPlay": "How to Play",
  "landing.navStrategy": "Strategy",
  "landing.navLeaderboard": "Leaderboard",

  // Verification form.
  "verify.enterEmail": "Enter your email to log in",
  // Heading and one line on the login page. The same form registers a new account, logs
  // an existing one in on another device, and changes the address on file, so it says
  // both things it can be rather than making the reader pick a button first.
  "verify.title": "Log in or sign up",
  "verify.recoverHint": "The same email logs you back in on any device.",
  "verify.reEnterEmail": "Use a different email",
  "verify.emailPlaceholder": "email@example.com",
  "verify.newEmailPlaceholder": "new-email@example.com",

  // Chat.
  "chat.send": "Send",
  "chat.translateToggle": "Translate messages",
  "chat.translatedFrom": (_f: Fmt, language: string) => `Translated from ${language}`,
  "chat.showOriginal": "Show original",
  "chat.showTranslation": "Show translation",
  "chat.translateNeedsDownload": (_f: Fmt, languages: string) => `Translating from ${languages} needs a one-time download in your browser.`,
  "chat.translateNeedsDetector": "Translating needs a one-time download in your browser.",
  "chat.translateDownload": "Download",
  "chat.translateDownloading": (_f: Fmt, percent: number) => `Downloading translation model: ${percent}%`,

  // Cosmetics and the store.
  "skins.verifyToSpend":
    "Verify your email to spend credits and buy more. Credits you win from meteorites and quests are kept.",
  "skins.inviteFriends": "Invite friends",
  "skins.referralLine": (f: Fmt, reward: number, energy: number) =>
    `${f.n(reward)} credits when somebody who follows your link reaches ${f.n(energy)} total energy.`,
  "skins.referralCampaignLine": (f: Fmt, reward: number, energy: number, left: string) =>
    `${f.n(reward)} credits, double the usual, when somebody who follows your link in the next ${left} reaches ${f.n(energy)} total energy.`,
  "skins.buyFor": (f: Fmt, price: number) => `Buy · ${f.n(price)}`,
  "skins.buyNamed": (_f: Fmt, name: string) => `Buy ${name}`,
  "skins.spendDetail": (f: Fmt, price: number, before: number, after: number) =>
    `Spend ${f.n(price)} credits — balance ${f.n(before)} → ${f.n(after)}.`,
  /** The panel's own credits balance, above the packs. */
  "skins.creditsBalance": (f: Fmt, credits: number) => `Credits: ${f.n(credits)}`,
  "skins.packBonus": (f: Fmt, n: number) => `+${f.n(n)} bonus`,
  "skins.bonusEndsIn": (_f: Fmt, name: string, left: string) => `${name} ends in ${left}`,
  "skins.bestValue": "Best value",
  "sale.body": "Every pack gives extra credits until the timer runs out.",
  "sale.name.irregular": "Bonus credits",
  "sale.name.christmas": "Christmas bonus",
  "sale.name.black-friday-2026": "Black Friday bonus",
  /** The invite section's running totals. */
  "skins.inviteStats": (f: Fmt, invited: number, rewarded: number, earned: number) =>
    `Invited ${f.n(invited)} · Rewarded ${f.n(rewarded)} · Earned ${f.n(earned)} credits`,
  "skins.applyColourFor": (f: Fmt, price: number) => `Apply colour · ${f.n(price)} credits`,

  // Tech panel.
  "tech.max": "MAX",
  "tech.energyBlurb": "Energy comes from your suns and supplied bases.",
  "tech.treeLabel": "Tech tree",
  "tech.zoomIn": "Zoom in",
  "tech.zoomOut": "Zoom out",
  "tech.fit": "Fit",
  "tech.kind.probe": "Probe tech",
  "tech.kind.base": "Base tech",
  "tech.kind.module": "Base module",
  "tech.kind.helper": "Field effect, helps you",
  "tech.kind.hinderer": "Field effect, hinders enemies",
  /** A line step's kind line: "Base module, Energy step 2". */
  "tech.kind.step": (f: Fmt, line: string, step: number) => `Base module, ${line} step ${f.n(step)}`,
  "tech.row.level": "Level",
  "tech.row.now": "Now",
  "tech.row.next": "Next",
  "tech.row.atMax": (f: Fmt, max: number) => `At ${f.n(max)}`,
  "tech.row.fieldSlots": "Slots on a base",
  "tech.row.stack2": "2 bases overlapping",
  "tech.row.stack3": "3 bases",
  "tech.row.stackWith": (f: Fmt, tech: string, level: number) => `3 bases with your ${tech} ${f.n(level)}`,
  "tech.row.onBase": "On a base",
  "tech.row.slots": "Slots",
  "tech.row.opensAt": "Opens at",
  "tech.row.parentNow": (_f: Fmt, tech: string) => `${tech} now`,
  /** A value held at the combined cap, e.g. "2.000x (cap)". */
  "tech.capped": (_f: Fmt, value: string) => `${value} (cap)`,
  "tech.notUnlocked": "not unlocked",
  /** An unbought field effect's sentence, quoted at level 1. */
  "tech.fromLevelOne": (_f: Fmt, effect: string) => `${effect} from level 1`,
  "tech.unlock": "Unlock",
  "tech.plusLevels": (f: Fmt, n: number) => `+${f.n(n)} levels`,
  "tech.affordableIn": (_f: Fmt, duration: string) => `Affordable in ${duration}.`,
  "tech.queue.title": "Research queue",
  "tech.queue.add": "Add to queue",
  "tech.queue.clear": "Clear",
  "tech.queue.entry": (f: Fmt, name: string, level: number) => `${name} ${f.n(level)}`,
  "tech.queue.nextIn": (_f: Fmt, duration: string) => `Next in ${duration}`,
  "tech.queue.nextNow": "Bought within a minute",
  "tech.queue.noIncome": "Waiting for income",
  "tech.queue.paused": "Paused until the Command Center is rented again",
  "tech.queue.needsCc": "Needs the Command Center",
  "tech.queue.full": (f: Fmt, n: number) => `The queue holds ${f.n(n)} levels`,
  "tech.queue.locked": "Queue what opens it first",
  "tech.queue.max": "Queued up to the max level",
  "tech.queue.moveUp": "Move up",
  "tech.queue.moveDown": "Move down",
  "tech.queue.remove": "Remove",
  "tech.needsAway": (f: Fmt, tech: string, level: number, energy: number) =>
    `Needs ${tech} ${f.n(level)}, ${f.n(energy)} energy away.`,
  "tech.energyAway": (f: Fmt, energy: number) => `${f.n(energy)} energy away.`,
  "tech.opensLater": "Opens later",
  "tech.opensAt": (f: Fmt, level: number) => `at ${f.n(level)}`,
  /** The panel's own energy balance, and the rate it grows at (the latter reuses
   *  `cc.cpu.rate`, which says the same thing about a different pool). */
  "tech.energyLine": (f: Fmt, energy: number) => `Energy: ${f.n(energy)}`,
  /** The collapse-bonus line: how many collapses, and what that raised each sun's rate to. */
  "tech.collapseBonus": (f: Fmt, count: number, rate: number) =>
    `${f.n(count)} ${f.plural(count, "collapse", "collapses")}, each sun earns ${f.n(rate)} instead of 1`,
  /** The level badge next to an upgrade's name, e.g. "Lv 3". */
  "tech.level": (f: Fmt, level: number) => `Lv ${f.n(level)}`,
  "tech.levelOf": (f: Fmt, level: number, max: number) => `${f.n(level)}/${f.n(max)}`,
  /** The Upgrade button's tooltip: energy held over what the next level costs. */
  "tech.energyProgress": (f: Fmt, have: number, cost: number) => `${f.n(have)} / ${f.n(cost)} energy`,
  /** The Upgrade button's second line: what the next level costs. */
  "tech.costEnergy": (f: Fmt, cost: number) => `${f.n(cost)} energy`,
  /** The reset button's tooltip: energy a full re-spec returns. */
  "tech.refundsEnergy": (f: Fmt, amount: number) => `Refunds ${f.n(amount)} energy`,
  "tech.resetFor": (f: Fmt, cost: number) => `Reset all upgrades · ${f.n(cost)} credits`,
  "tech.resetConfirmDetail": (f: Fmt, cost: number, refund: number) =>
    `Spend ${f.n(cost)} credits to reset every upgrade to level 0 and refund ${f.n(refund)} energy.`,
  "tech.refundFor": (f: Fmt, cost: number) => `Refund · ${f.n(cost)} credits`,
  "tech.refundTitle": (_f: Fmt, name: string) => `Refund ${name}`,
  "tech.refundConfirmDetail": (f: Fmt, cost: number, refund: number, name: string) =>
    `Spend ${f.n(cost)} credits to set ${name} back to level 0 and refund ${f.n(refund)} energy.`,
  "tech.refundBlocked": (_f: Fmt, name: string) => `Refund ${name} first.`,

  // Command Center, the rest of it.
  "cc.apply": "Apply",
  "cc.addFilter": "Add filter",
  "cc.chooseFilterPlaceholder": "Choose a filter…",
  "cc.mapSelection": "Map selection",
  "cc.useMapSelection": "Use map selection",
  "cc.daysLeft": (f: Fmt, days: number) =>
    `${f.n(days)} ${f.plural(days, "day", "days")} left`,
  "cc.haveCredits": (f: Fmt, credits: number) =>
    `You have ${f.n(credits)} credits. Buy more in the Customize panel.`,
  "cc.rentBlurb": (
    f: Fmt,
    monthCredits: number,
    monthDays: number,
    dayCredits: number,
    dayDays: number,
  ) =>
    `The Command Center selects planets, suns, black holes and bases by condition and applies one ` +
    `action to all of them. ${f.n(monthCredits)} credits for ${f.n(monthDays)} days, or ` +
    `${f.n(dayCredits)} credits for ${f.n(dayDays)} ${f.plural(dayDays, "day", "days")}. ` +
    `Automation you set up with it keeps running after the subscription ends.`,
  "cc.rentFor": (f: Fmt, credits: number, days: number) =>
    `Rent · ${f.n(credits)} credits · ${f.n(days)} ${f.plural(days, "day", "days")}`,
  "cc.renewFor": (f: Fmt, credits: number, days: number) =>
    `Renew · ${f.n(credits)} credits · ${f.n(days)} ${f.plural(days, "day", "days")}`,
  "cc.rentDetail": (f: Fmt, credits: number, days: number) =>
    `${f.n(credits)} credits for ${f.n(days)} ${f.plural(days, "day", "days")} of Command ` +
    `Center access.`,
  "cc.renewDetail": (f: Fmt, credits: number, days: number, daysLeft: number) =>
    `${f.n(credits)} credits adds ${f.n(days)} ${f.plural(days, "day", "days")} to the ` +
    `${f.n(daysLeft)} you have left.`,
  /** The footer count. One entry: the noun sits between two numbers, and where the verb
   *  goes is the translation's business. */
  "cc.tally": (f: Fmt, matched: number, total: number, noun: string, changing: number) =>
    `${f.n(matched)} of ${f.n(total)} ${noun} matched · ${f.n(changing)} will change`,
  "cc.skippedBelowFloor": (f: Fmt, skipped: number) =>
    `${f.n(skipped)} skipped: too small to land, or held back by the small-swarm allowance`,
  "cc.countedFirst": (f: Fmt, limit: number, noun: string) =>
    `Counted the first ${f.n(limit)} ${noun}; the real totals are higher.`,

  // Canvas and shared chrome.
  "rim.box": "Select",
  "rim.cursor": "Cursor",
  "canvas.cursorHelp": "Map cursor (M): arrow keys step from body to body and read each one",
  "rim.boxAdd": "Box+",
  "canvas.boxSelectHelp":
    "Box select: drag empty space to pick your planets (B), or your suns or black holes if the box holds no planet. Hold Shift to add to the selection.",
  /** The Box button's second on state. Shift is a key, so on a touchscreen this button is
   *  the only way to add a box to a selection instead of replacing it. */
  "canvas.boxSelectAddHelp":
    "Box select, adding: each box adds to the selection instead of replacing it.",
  "rim.linesAll": "Lines",
  "rim.linesSwarms": "Swarms",
  "rim.linesNone": "Hidden",
  "canvas.linesAllHelp": "Lines: automations and swarms are drawn. Click to hide automation lines.",
  "canvas.linesSwarmsHelp": "Lines: only swarms in flight are drawn. Click to hide all lines.",
  "canvas.linesNoneHelp": "Lines: hidden. Swarms show only as their head and count. Click to show all lines.",
  "canvas.tapTargetToSend": "tap a target to send",
  "radial.baseUpgradeCost": (f: Fmt, held: number, cost: number) =>
    `${f.n(held)} / ${f.n(cost)} super-probes`,
  "canvas.raiseBaseTitle": "Raise a base?",
  "canvas.raiseBaseDetail":
    "This puts a level-1 base of yours on that cell. It costs nothing, holds no super-probes and pays nothing until you supply it. While it is empty, any enemy payload takes it.",
  "canvas.raiseBaseConfirm": "Raise",
  "canvas.abandonBaseTitle": "Abandon this base?",
  "canvas.abandonBaseDetailEmpty":
    "The base is removed and its cell is freed. You can raise a new one straight away.",
  "canvas.abandonBaseDetailSupplied":
    "The base turns neutral and you lose its super-probes. It pays nobody and disappears once it runs dry.",
  "canvas.abandonBaseConfirm": "Abandon",
  "flash.raiseNoModifiers": "Raising a base takes no payload. Release without holding a key.",
  "canvas.collapseBlackHole": "Collapse black hole",
  "canvas.collapseWarning": (f: Fmt, before: number, after: number) =>
    `This destroys the entire galaxy, every planet and sun in it, including your own. You gain a prestige level: each sun you own earns ${f.n(after)} energy per minute instead of ${f.n(before)}, permanently and everywhere. Every clanmate holding a sun in this galaxy gains a level too.`,
  "common.cancel": "Cancel",
  "common.close": "Close",
  "install.iosHelp": "Tap the Share button in the browser toolbar, then Add to Home Screen.",

  // Connection state, shown in-game while the socket is down. Not on the landing screen,
  // which has its own status line off ConnectPhase directly.
  "conn.reconnecting":
    "Reconnecting. What you see is from before the connection dropped, and nothing you do is being sent.",
  "conn.offline":
    "No connection. What you see is from before it dropped, and nothing you do is being sent.",

  // ── Relative time ──────────────────────────────────────────────────────────────
  // The thresholds live in makeFmt and are the same everywhere; only the wording is here.
  "time.justNow": "just now",
  "time.minutesAgo": (f: Fmt, n: number) => `${f.n(n)}m ago`,
  "time.hoursAgo": (f: Fmt, n: number) => `${f.n(n)}h ago`,
  "time.daysAgo": (f: Fmt, n: number) => `${f.n(n)}d ago`,

  // ── Event log: titles ──────────────────────────────────────────────────────────
  // Keyed by log_type. The panel and the push notification read the same entries, which
  // is how the two stopped being separate hand-maintained lists that had drifted apart.
  "log.title.attacked": "Planet Attacked",
  "log.title.base_raised": "Base Raised",
  "log.title.base_lost": "Base Dormant",
  "log.title.base_expired": "Base Expired",
  "log.title.base_module": "Module Built",
  "log.built.refinery": "Refinery built",
  "log.built.generator": "Upgraded to Generator",
  "log.built.reactor": "Upgraded to Reactor",
  "log.built.beacon": "Beacon built",
  "log.built.array": "Upgraded to Array",
  "log.built.projector": "Upgraded to Projector",
  "log.built.shipyard": "Shipyard built",
  "log.built.warpGate": "Upgraded to Warp Gate",
  "log.built.bastion": "Bastion built",
  "log.built.citadel": "Upgraded to Citadel",
  "log.built.anchor": "Upgraded to Anchor",
  "log.built.fortress": "Upgraded to Fortress",
  "log.built.habitat": "Habitat built",
  "log.built.siphon": "Siphon built",
  "log.built.staging": "Staging built",
  "log.built.breach": "Breach built",
  "log.built.bunker": "Bunker built",
  "log.built.shield": "Shield built",
  "log.built.accelerator": "Accelerator built",
  "log.built.interdictor": "Interdictor built",

  // ── Base modules: the Build panel ──────────────────────────────────────────────
  "module.refinery": "Refinery",
  "module.generator": "Generator",
  "module.reactor": "Reactor",
  "module.beacon": "Beacon",
  "module.array": "Array",
  "module.projector": "Projector",
  "module.shipyard": "Shipyard",
  "module.warpGate": "Warp Gate",
  "module.bastion": "Bastion",
  "module.citadel": "Citadel",
  "module.anchor": "Anchor",
  "module.fortress": "Fortress",
  "module.habitat": "Habitat",
  "module.siphon": "Siphon",
  "module.staging": "Staging",
  "module.breach": "Breach",
  "module.bunker": "Bunker",
  "module.shield": "Shield",
  "module.accelerator": "Accelerator",
  "module.interdictor": "Interdictor",
  "build.line.energy": "Energy",
  "build.line.radius": "Radius",
  "build.line.launch": "Launch",
  "build.line.defence": "Defence",
  "build.title": (f: Fmt, name: string, level: number) => `${name}, level ${f.n(level)}`,
  "build.baseFallback": "Base",
  "build.slotsUsed": (f: Fmt, used: number, total: number) => `${f.n(used)} of ${f.n(total)} slots used`,
  "build.economy": (f: Fmt, burn: number, pay: number) => `Burns ${f.n(burn)}, pays ${f.n(pay)} energy per minute`,
  "build.nothing": "Nothing built",
  "build.effect.energy": (f: Fmt, n: number) => `${f.n(n)} energy per minute`,
  "build.effect.radius": (f: Fmt, r: number) => `Field effects reach ${f.n(r)}`,
  "build.effect.shipyard": "Launches super-probes at suns and black holes",
  "build.effect.warpGate": "Launches can jump through any friendly Warp Gate",
  "build.effect.anchor": (f: Fmt, pct: number) => `Warp Gate, and jumps exiting here lose only ${f.n(pct)}%`,
  "build.effect.defence": (f: Fmt, mult: number) => `Garrison counts x${f.n(mult)} against attackers`,
  "build.action.build": (f: Fmt, step: string, slots: number) =>
    `Build ${step} (${f.n(slots)} ${f.plural(slots, "slot", "slots")})`,
  "build.action.upgrade": (f: Fmt, step: string, delta: number) =>
    `Upgrade to ${step} (+${f.n(delta)} ${f.plural(delta, "slot", "slots")})`,
  "build.complete": "Complete",
  "build.reason.slots": (f: Fmt, missing: number, level: number) =>
    `Needs ${f.n(missing)} more ${f.plural(missing, "slot", "slots")}, upgrade the base to level ${f.n(level)}`,
  "build.reason.full": (f: Fmt, missing: number, max: number) =>
    `Needs ${f.n(missing)} more ${f.plural(missing, "slot", "slots")} than a level-${f.n(max)} base has`,
  "build.reason.supply": "Supply the base first",
  "build.reason.unlock": "Unlock in the tech tree",
  "build.reason.radius": "Needs a Radius step",
  /** A built step its owner's tree no longer opens: it stays, and does nothing until then. */
  "build.inactive": (f: Fmt, step: string, tech: string, level: number) =>
    `${step} is inactive until ${tech} ${f.n(level)}`,
  "build.fieldEffects": "Field effects",
  "build.fieldBuilt": "Built",
  "build.fieldSlots": (f: Fmt, slots: number) => `${f.n(slots)} ${f.plural(slots, "slot", "slots")}`,
  "build.confirmFieldDetail": (f: Fmt, slots: number) =>
    `It uses ${f.n(slots)} ${f.plural(slots, "slot", "slots")} and cannot be removed.`,
  "build.confirmTitle": (_f: Fmt, step: string, name: string) => `Build ${step} on ${name}?`,
  "build.confirmDetail": (f: Fmt, slots: number) =>
    `It uses ${f.n(slots)} ${f.plural(slots, "slot", "slots")} in total and cannot be removed.`,
  "build.confirm": "Build",
  "build.legacyNote": (f: Fmt, energy: number, radius: number) =>
    `This base runs on the old rules: ${f.n(energy)} energy per minute, radius ${f.n(radius)}. Building the first module switches it to modules with all slots empty.`,

  // ── Clan markers ───────────────────────────────────────────────────────────────
  "marker.title": "Clan marker",
  "marker.attack": "Attack",
  "marker.defend": "Defend",
  "marker.supply": "Supply",
  "marker.clear": "Clear",
  "log.title.clan_marker": "Clan Marker",
  "log.clanMarker.attack": (_f: Fmt, name: string) => `${name} marked a body to attack`,
  "log.clanMarker.defend": (_f: Fmt, name: string) => `${name} marked a body to defend`,
  "log.clanMarker.supply": (_f: Fmt, name: string) => `${name} marked a body to supply`,
  // Non-aggression pacts between clans (ClanPactsSection, nap.ts).
  "clan.pacts": "Non-aggression pacts",
  "clan.pactsEmpty": "No pacts.",
  "clan.pactClanPlaceholder": "Clan to offer a pact",
  "clan.pactOffer": "Offer pact",
  "clan.pactAccept": "Accept",
  "clan.pactDecline": "Decline",
  "clan.pactWithdraw": "Withdraw",
  "clan.pactCancel": "Cancel pact",
  "clan.pactRenew": "Offer renewal",
  "clan.pact.offeredByUs": "Offered, waiting for an answer",
  "clan.pact.offeredToUs": "Offers your clan a pact",
  "clan.pact.inForce": "In force",
  "clan.pact.ending": (f: Fmt, h: number) => `Cancelled, binds for ${f.n(h)} ${f.plural(h, "hour", "hours")} more`,
  "clan.pact.renewalByUs": (f: Fmt, h: number) => `Cancelled, ${f.n(h)} ${f.plural(h, "hour", "hours")} left. Renewal offered`,
  "clan.pact.renewalToUs": (f: Fmt, h: number) => `Cancelled, ${f.n(h)} ${f.plural(h, "hour", "hours")} left. They offer to renew`,
  "clan.error.clanNotFound": "No clan with that name.",
  "clan.error.ownClan": "That is your own clan.",
  "fail.pactOffer": "Pact offer refused.",
  "fail.pactAccept": "Could not accept the pact.",
  "fail.pactCancel": "Could not cancel the pact.",
  "fail.pactAttackInFlight": "Not while either clan has a swarm on its way to the other.",
  "fail.clanJoinPactFlight": "Cannot join while a swarm is flying between you and a clan pact partner.",
  "confirm.pactCancelTitle": (_f: Fmt, name: string) => `Cancel the pact with ${name}`,
  "confirm.pactCancelDetail": (f: Fmt, h: number) => `Both clans stay bound for ${f.n(h)} ${f.plural(h, "hour", "hours")}. After that, either side can attack the other.`,
  "nap.sendRefused": "A non-aggression pact forbids sending probes to this player.",
  "log.title.clan_nap": "Non-Aggression Pact",
  "log.napOffered": (_f: Fmt, who: string, from: string, to: string) => `${who} (${from}) offered a pact to ${to}`,
  "log.napAccepted": (_f: Fmt, who: string, clan: string, other: string) => `${who} (${clan}) accepted the pact with ${other}`,
  "log.napCancelled": (f: Fmt, who: string, clan: string, other: string, hours: string) => `${who} (${clan}) cancelled the pact with ${other}. It binds for ${f.n(+hours)} ${f.plural(+hours, "hour", "hours")} more`,
  "log.napOfferDropped": (_f: Fmt, who: string, clan: string, other: string) => `${who} (${clan}) dropped the pact offer with ${other}`,
  "log.napOfferDisbanded": (_f: Fmt, clan: string) => `The pact offer with ${clan} ended: that clan was disbanded`,
  "log.napClanDisbanded": (f: Fmt, clan: string, hours: string) => `${clan} was disbanded. The pact with them binds for ${f.n(+hours)} ${f.plural(+hours, "hour", "hours")} more`,
  "log.napEnded": (_f: Fmt, a: string, b: string) => `The pact between ${a} and ${b} has ended`,
  "log.napSwarmLost": (f: Fmt, owner: string, n: string) => `A swarm of ${f.n(+n)} was lost at ${owner}'s body: your clans have a pact`,
  "log.napSwarmTurnedAway": (f: Fmt, sender: string, n: string) => `A swarm of ${f.n(+n)} from ${sender} was lost: your clans have a pact`,
  "clan.markers": "Markers",
  "clan.markersEmpty": "No markers up.",
  "clan.markerRow": (f: Fmt, kind: string, body: string, name: string, minutes: number) =>
    `${kind}: ${body}, set by ${name}, ${f.n(minutes)} min left`,

  // ── Warp Gate jumps in the send dial ───────────────────────────────────────────
  "jump.label": "Jump via",
  "jump.none": "None, fly direct",
  "jump.gate": (_f: Fmt, gate: string, owner: string) => `${gate} (${owner})`,
  "jump.loss": (f: Fmt, pct: number) => `${f.n(pct)}% is lost on the jump`,
  "jump.lossToll": (f: Fmt, pct: number, toll: number) => `${f.n(pct)}% is lost on the jump, then ${f.n(toll)}% at the border`,
  "logs.group.bases": "Bases",
  "log.baseRaised": "Base raised",
  "log.baseLost": "Base ran out of super-probes and went dormant",
  "log.baseExpired": "Base stayed empty too long and was removed",
  "log.capturedBase": "Captured neutral base",
  "log.gaveBase": (f: Fmt, count: string, name: string) => `Gave ${f.n(Number(count))} base(s) to ${name}`,
  "log.receivedBase": (f: Fmt, count: string, name: string) => `Received ${f.n(Number(count))} base(s) from ${name}`,
  "log.title.conquered": "Planet Conquered",
  "log.title.lost": "Planet Lost",
  "log.title.supported": "Planet Supported",
  "log.title.incoming": "Incoming Attack",
  "log.title.sun_attacked": "Sun Attacked",
  "log.title.sun_conquered": "Sun Conquered",
  "log.title.sun_lost": "Sun Lost",
  "log.title.sun_supported": "Sun Supported",
  "log.title.sun_incoming": "Sun Incoming Attack",
  "log.title.bh_attacked": "Black Hole Attacked",
  "log.title.bh_conquered": "Black Hole Conquered",
  "log.title.bh_lost": "Black Hole Lost",
  "log.title.bh_supported": "Black Hole Supported",
  "log.title.bh_incoming": "Black Hole Incoming Attack",
  "log.title.bh_unstable": "Black Hole Unstable",
  "log.title.bh_collapsed": "Galaxy Collapsed",
  "log.title.clan_invite": "Clan Invite",
  "log.title.clan_joined": "Joined Clan",
  "log.title.clan_kicked": "Kicked from Clan",
  "log.title.gave": "Given Away",
  "log.title.received": "Received",
  "log.title.meteorite": "Meteorite Claimed",
  "log.title.referral": "Invite Rewarded",
  "log.title.command": "Command Center",
  "log.title.watch": "Watch",
  "log.title.tech_refund": "Tech Refunded",
  "log.techRefund": (f: Fmt, amount: string) => `Tech tree reset: ${f.n(Number(amount))} energy refunded`,
  "log.researchQueue": (f: Fmt, tech: string, level: string) => `Research queue bought ${en[techNameKey(tech)] ?? tech} ${f.n(+level)}`,
  /** For a log_type this bundle does not know, which a newer server module can send. */
  "log.title.default": "Event",

  // ── Event log: bodies ──────────────────────────────────────────────────────────
  // Named by what happened, not by log_type: several types have two variants (taken from
  // a player versus captured neutral), so the key rides in the row's payload while
  // log_type keeps its other jobs - colour, icon, and the subscription filter.
  //
  // Counts arrive as strings, because the payload is text on the wire. Coercing here
  // keeps every call site from having to remember.
  "log.incoming": (f: Fmt, name: string, probes: string) =>
    `${name} launched ${f.n(+probes)} ${f.plural(+probes, "probe", "probes")}`,
  "log.sunIncoming": (f: Fmt, name: string, probes: string) =>
    `${name} launched ${f.n(+probes)} ${f.plural(+probes, "probe", "probes")} at your sun`,
  "log.bhIncoming": (f: Fmt, name: string, probes: string) =>
    `${name} launched ${f.n(+probes)} ${f.plural(+probes, "super-probe", "super-probes")} at the black hole`,

  "log.sentProbes": (f: Fmt, name: string, n: string) =>
    `${name} sent ${f.n(+n)} ${f.plural(+n, "probe", "probes")}`,
  "log.sentSuperProbes": (f: Fmt, name: string, n: string) =>
    `${name} sent ${f.n(+n)} ${f.plural(+n, "super-probe", "super-probes")}`,
  "log.sentMegaprobes": (f: Fmt, name: string, n: string) =>
    `${name} sent ${f.n(+n)} ${f.plural(+n, "megaprobe", "megaprobes")}`,

  // A log row that stands for several merged repeats: the sentence, then how many events.
  "log.repeat": (f: Fmt, sentence: string, n: string) =>
    `${sentence} (${f.n(+n)} ${f.plural(+n, "time", "times")})`,

  "log.takenFrom": (_f: Fmt, name: string) => `Taken from ${name}`,
  "log.lostTo": (_f: Fmt, name: string) => `Lost to ${name}`,
  "log.capturedNeutralPlanet": "Captured neutral planet",
  "log.capturedNeutralSun": "Captured neutral sun with super-probes",
  "log.capturedNeutralBlackHole": "Captured neutral black hole",
  "log.blackHoleUnstable": (f: Fmt, hours: string) =>
    `Consuming its garrison. ${f.n(+hours)} ${f.plural(+hours, "hour", "hours")} left at the current rate`,
  "log.blackHoleCollapsed": "Garrison ran out. The galaxy collapsed and paid nobody",
  "log.collapsePrestige": (f: Fmt, rate: string) =>
    `+1 prestige. Every sun you own now earns ${f.n(+rate)} energy per minute`,
  "log.sunConqueredFrom": (_f: Fmt, name: string) => `Conquered by super-probes from ${name}`,
  "log.sunLostTo": (_f: Fmt, name: string) => `Lost to super-probe attack from ${name}`,

  "log.meteorite": (f: Fmt, credits: string) =>
    `+${f.n(+credits)} ${f.plural(+credits, "credit", "credits")}`,
  "log.referral": (f: Fmt, name: string, energy: string, credits: string) =>
    `${name} reached ${f.n(+energy)} energy. +${f.n(+credits)} ${f.plural(+credits, "credit", "credits")}`,

  // Clan rows carried a "{a}|{b}" payload before there was a general mechanism, and the
  // panel rejoined it with an em dash. Same output, without the ad-hoc delimiter.
  "log.clanInvite": (_f: Fmt, clan: string, sender: string) => `${clan} — ${sender}`,
  "log.clanJoined": (_f: Fmt, joiner: string, clan: string) => `${joiner} — ${clan}`,
  "log.clanKicked": (_f: Fmt, clan: string, leader: string) => `${clan} — ${leader}`,

  // One pair of log types covers all three bodies, so the body a row is about lives in
  // the key rather than in an argument: naming it inline is the only way each language
  // gets to put the noun where its grammar wants it.
  "log.gavePlanet": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "planet", "planets")} given to ${name}`,
  "log.receivedPlanet": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "planet", "planets")} received from ${name}`,
  "log.gaveSun": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "sun", "suns")} given to ${name}`,
  "log.receivedSun": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "sun", "suns")} received from ${name}`,
  "log.gaveBlackHole": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "black hole", "black holes")} given to ${name}`,
  "log.receivedBlackHole": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} ${f.plural(+count, "black hole", "black holes")} received from ${name}`,

  // The Command Center summary. Pluralised here rather than in Rust, which had its own
  // English match arms for the noun.
  "log.watch": (f: Fmt, name: string, subject: string, count: string) =>
    `${name}: ${f.n(+count)} or more ${subjectNoun(f, subject, +count)} match`,
  "log.command": (f: Fmt, subject: string, changed: string, matched: string) =>
    `${f.n(+changed)} ${subjectNoun(f, subject, +changed)} changed of ${f.n(+matched)} matched`,
  "log.commandSkipped": (
    f: Fmt,
    subject: string,
    changed: string,
    matched: string,
    skipped: string,
  ) =>
    `${en["log.command"](f, subject, changed, matched)}, ${f.n(+skipped)} skipped as too small to land or held back`,
  "log.commandOutOfCpu": (
    f: Fmt,
    subject: string,
    changed: string,
    matched: string,
    skipped?: string,
  ) =>
    `${en["log.command"](f, subject, changed, matched)}, stopped when CPU ran out${skipped && +skipped > 0 ? `, ${f.n(+skipped)} skipped as too small to land or held back` : ""}`,

  // ── Refused actions and confirmations ─────────────────────────────────────────────
  "common.cannotUndo": "I understand this cannot be undone.",
  "fail.clanCreate": "Could not create the clan. The name may be taken.",
  "fail.clanLeave": "Could not leave the clan.",
  "fail.clanDisband": "Could not disband the clan.",
  "fail.clanJoin": (f: Fmt, max: number) =>
    `Could not join the clan. A clan holds at most ${f.n(max)} members, and this one may be full.`,
  "fail.skipTutorial": "Could not skip the tutorial.",
  "fail.clanDecline": "Could not decline the invite.",
  "fail.clanInvite": "Invite refused. The clan may be full, or the player is already invited or in a clan.",
  "fail.clanWithdraw": "Could not cancel the invite.",
  "fail.clanRole": "Could not change the role.",
  "fail.clanKick": "Could not remove the player from the clan.",
  "fail.chatSend": "Message not sent.",
  "fail.chatTooFast": "Sending too fast. Wait a few seconds.",
  "fail.chatDuplicate": "You just sent that message.",
  "fail.cosmetic": "Could not apply the change.",
  "fail.emote": "Emote refused.",
  "fail.star": "Could not change the star.",
  "fail.purchase": "Purchase refused. No credits were spent.",
  "fail.checkout": "Could not open the checkout. Try again.",
  "fail.techUpgrade": "Upgrade refused. No energy was spent.",
  "fail.researchQueue": "Research queue not changed.",
  "fail.techReset": "Reset refused. No credits were spent.",
  "fail.techRefund": "Refund refused. No credits were spent.",
  "fail.setting": "Could not save the setting.",
  "fail.upgrade": "Upgrade refused.",
  "fail.abandon": "Abandon refused.",
  "fail.build": "Build refused.",
  "fail.jump": "Jump refused.",
  "fail.send": "Send refused.",
  "fail.marker": "Marker refused.",
  "fail.collapse": "Collapse refused. Nothing was destroyed.",
  "fail.give": "Handover refused. Nothing changed hands.",
  "fail.rent": "Command Center purchase refused. No credits were spent.",
  "fail.boost": "Boost purchase refused. No credits were spent.",
  "fail.presetDelete": (_f: Fmt, name: string) => `Could not delete "${name}".`,
  "confirm.disbandTitle": "Disband the clan",
  "confirm.disbandDetail": (_f: Fmt, name: string) => `${name} is deleted with its pending invites, and every member leaves it. Suns held together with former clanmates are rechecked and may change hands.`,
  "confirm.leaveTitle": "Leave the clan",
  "confirm.leaveDetail": (_f: Fmt, name: string) => `You leave ${name}. Rejoining needs a new invite. Suns held together with its members are rechecked and may change hands.`,
  "confirm.kickTitle": (_f: Fmt, name: string) => `Kick ${name} from the clan`,
  "confirm.kickDetail": "They need a new invite to rejoin. Suns held together with them are rechecked and may change hands.",
  "confirm.presetDeleteDetail": "The preset and any schedule on it are removed.",
  "common.delete": "Delete",

  // ── Disabled reasons ──────────────────────────────────────────────────────────────
  "skins.notEnoughCredits": (f: Fmt, price: number, have: number) => `Needs ${f.n(price)} credits. You have ${f.n(have)}.`,

  // ── Push notification problems ────────────────────────────────────────────────────
  "logs.pushDenied": "Notifications are blocked for this site in the browser settings.",
  "logs.pushFailed": "Could not turn on notifications. Try again.",

  // ── Command Center outcome ────────────────────────────────────────────────────────
  "cc.ran": (_f: Fmt, action: string) => `"${action}" ran. What it changed is in Logs.`,
  "cc.runFailed": (_f: Fmt, action: string) => `"${action}" was refused. Nothing changed and no CPU was spent.`,

  // ── Wording pass ───────────────────────────────────────────────────────────────
  "select.count": (f: Fmt, n: number, noun: string) => `${f.n(n)} ${noun} selected`,
  "clan.sentInvites": "Sent invites",
  "clan.full": (f: Fmt, max: number) => `The clan is full (${f.n(max)} members).`,
  "installPrompt.dontShow": "Don't show again",
  "shortcuts.title": "Keyboard and mouse",
  "shortcuts.pan": "WASD, or the arrow keys outside map cursor mode: move the camera",
  "shortcuts.zoom": "+ and -, or the mouse wheel: zoom",
  "shortcuts.box": "B: box select on or off. Shift while boxing adds to the selection",
  "shortcuts.ctrlDrag": "Ctrl or Cmd and drag: box select without the mode, always adding",
  "shortcuts.digits": "0 to 9 while dragging a launch: send 10% to 90%, 0 sends everything",
  "shortcuts.exact": "C while dragging a launch: send exactly enough to take the target or level it up",
  "shortcuts.defend": "G while dragging a launch onto your own planet: send exactly enough to hold it against every hostile swarm on its way",
  "shortcuts.space": "Space while dragging a launch: set an automation instead of launching once",
  "shortcuts.escape": "Escape: close the dialog, panel or menu on top, then clear the selection",
  "shortcuts.clearClick": "Double-click empty space: clear the selection",
  "shortcuts.enemy": "Click an enemy body: open its owner's card",
  "shortcuts.help": "?: show this list",
  "shortcuts.record": "V: open the recording panel. Any pan or zoom takes the camera back from the director",
  "shortcuts.mapFocus": "M, Tab or the Cursor button: map cursor mode on or off. Arrow keys then step from body to body and read each one",
  "shortcuts.mapShift": "Shift and an arrow key on the map: step only to bodies with the same owner as this one",
  "shortcuts.mapPages": "Page Up and Page Down on the map: step through your own bodies. Home jumps to your strongest",
  "shortcuts.mapInfo": "R on the map: what lies around, by direction. L: where this is in the galaxy. I: incoming attacks",
  "shortcuts.mapSend": "Space in map cursor mode: add the body to the selection or take it out. Enter: what a tap there does, which sends the selection when there is one",
  "a11y.mapRole": "galaxy map",
  "a11y.mapCursorLabel": "Galaxy map. Press M for the map cursor: arrow keys step between bodies, R reads what is around, L where you are, I incoming attacks. Space selects, Enter acts. Question mark lists every key.",
  "cursor.on": "Map cursor on.",
  "cursor.off": "Map cursor off.",
  "cursor.empty": "Nothing loaded here yet. Try an arrow key or Home.",
  "cursor.dir.n": "north",
  "cursor.dir.ne": "north-east",
  "cursor.dir.e": "east",
  "cursor.dir.se": "south-east",
  "cursor.dir.s": "south",
  "cursor.dir.sw": "south-west",
  "cursor.dir.w": "west",
  "cursor.dir.nw": "north-west",
  "cursor.rel.self": "your",
  "cursor.rel.ally": "allied",
  "cursor.rel.enemy": "enemy",
  "cursor.rel.neutral": "neutral",
  "cursor.bodyHead": (_f: Fmt, relation: string, kind: string) => `${relation} ${kind}`,
  "cursor.level": (f: Fmt, level: number) => `level ${f.n(level)}`,
  "cursor.owner": (_f: Fmt, name: string) => `owner ${name}`,
  "cursor.step": (f: Fmt, dir: string, cells: number, body: string) =>
    `${dir}, ${f.n(cells)} ${f.plural(cells, "cell", "cells")}: ${body}`,
  "cursor.nothing": (_f: Fmt, dir: string) => `Nothing loaded to the ${dir}. Moving the view ${dir}.`,
  "cursor.noOwn": "You hold nothing on the map.",
  "cursor.radarHead": (f: Fmt, radius: number) => `Within ${f.n(radius)} cells`,
  "cursor.radarEmpty": (f: Fmt, radius: number) => `Nothing loaded within ${f.n(radius)} cells.`,
  "cursor.radarSector": (f: Fmt, dir: string, counts: string, nearest: number) =>
    `${dir}: ${counts}, nearest ${f.n(nearest)} ${f.plural(nearest, "cell", "cells")}`,
  "cursor.radar.self": (f: Fmt, n: number) => `${f.n(n)} yours`,
  "cursor.radar.ally": (f: Fmt, n: number) => `${f.n(n)} allied`,
  "cursor.radar.enemy": (f: Fmt, n: number) => `${f.n(n)} enemy`,
  "cursor.radar.neutral": (f: Fmt, n: number) => `${f.n(n)} neutral`,
  "cursor.whereGalaxy": (f: Fmt, cells: number, dir: string, galaxy: bigint, toEdge: number) =>
    `Galaxy ${f.n(galaxy)}, ${f.n(cells)} cells ${dir} of its centre, ${f.n(toEdge)} cells inside its edge`,
  "cursor.whereCentre": (f: Fmt, galaxy: bigint, toEdge: number) =>
    `The centre of galaxy ${f.n(galaxy)}, ${f.n(toEdge)} cells from its edge`,
  "cursor.whereDeep": (f: Fmt, galaxy: bigint, toEdge: number, dir: string) =>
    `Deep space. The edge of galaxy ${f.n(galaxy)} is ${f.n(toEdge)} cells to the ${dir}`,
  "cursor.whereNowhere": "Deep space, no galaxy loaded",
  "cursor.nearestOwn": (f: Fmt, cells: number, dir: string) =>
    `Your nearest body is ${f.n(cells)} ${f.plural(cells, "cell", "cells")} ${dir}`,
  "cursor.incoming": (f: Fmt, n: number) => `${f.n(n)} hostile ${f.plural(n, "swarm", "swarms")} incoming`,
  "cursor.incomingOne": (f: Fmt, probes: number, dir: string, seconds: number, target: string) =>
    `${f.n(probes)} from the ${dir}, arriving in ${f.duration(seconds * 1000)}${target ? ` at ${target}` : ""}`,
  "cursor.incomingNone": "No hostile swarms incoming.",
  "cursor.cannotSend": "The selection cannot send here.",
  "cursor.outOfRange": "Out of reach of the selection.",
  "cursor.sendTime": (_f: Fmt, time: string) => `A send takes ${time}`,
  "cursor.changedHands": (_f: Fmt, body: string) => `Changed hands: ${body}`,
  "cursor.selection": (f: Fmt, n: number) => `${f.n(n)} selected`,
  "cursor.cannotSelect": "This body cannot be selected.",
  "cursor.noMenu": "This body has no menu.",

  // ── Discoverability ───────────────────────────────────────────────────────────────
  "skins.previewing": "Previewing only. Nothing is bought or equipped until you press a button.",
  "common.previousPage": "Previous page",
  "common.nextPage": "Next page",

  // ── Cosmetics item names ──────────────────────────────────────────────────────────
  "skins.none": "None",

  // ── Attack dial ───────────────────────────────────────────────────────────────────
  "radial.send": "Send",
  "radial.clearAutoTitle": "Remove the automation",
  "radial.clearAutoDetail": "The sources stop sending to this target on their own. You can set it again from the dial.",

  // ── Touch gestures ────────────────────────────────────────────────────────────────
  "drop.cometFromSun": "Sun swarms cannot reach a comet. Send from a planet.",
  "drop.blackHoleFromPlanet": "Planets cannot reach a black hole. Send from a sun.",
  "drop.baseFromSun": "Sun swarms cannot reach a base. Send from a planet.",
  "drop.planetFromSun": "Sun swarms only reach suns and black holes.",
  "drop.planetFromBase": "A base only reaches suns, black holes and friendly bases.",
  "drop.needsShipyard": "Build a Shipyard to launch at suns and black holes.",
  "toast.zoomInToLaunch": "Zoom in to launch. Zoomed this far out, a drag pans the map.",
  "toast.tapTargetToSend": "Tap the planet to send probes to. Tap this planet again to cancel.",
  "radial.reinforce": "Reinforce",
  "canvas.tapToEditSelection": "drag to send, tap your own to add or remove",

  // ── Touch reasons ─────────────────────────────────────────────────────────────────
  "select.allMaxed": "Every selected planet is at max level, so there is nothing to automate.",
  "select.noAutoToClear": "No selected body has an automation to remove.",
  "logs.showOnMap": "Show on map",

  // ── Dial reasons ──────────────────────────────────────────────────────────────────
  "radial.autoUnreachable": "No automation to this target yet: its galaxy is still within its grace period.",
  // ── Accessibility and keyboard play ──────────────────────────────────────────────
  "a11y.withUnread": (_f: Fmt, name: string) => `${name}, unread`,
  "a11y.guestAccount": (_f: Fmt, name: string) => `${name}, guest account`,
  "a11y.mainNav": "Main",
  "a11y.mapLabel": "Galaxy map. Use the Focus panel (F) to act on your planets and suns by keyboard.",
  "a11y.skipToFocus": "Skip to the Focus panel",
  "a11y.rank": "Rank",
  "a11y.you": "(you)",
  "a11y.done": "done",
  "a11y.bodyMenu": (_f: Fmt, kind: string) => `${kind} menu`,
  "a11y.sortedAsc": "sorted ascending",
  "a11y.sortedDesc": "sorted descending",
  "a11y.dialSendLabel": "Probes to send",
  "a11y.dialThresholdLabel": "Automation threshold",
  "a11y.dialThreshold": (f: Fmt, value: number, unit: string) => `${f.n(value)} ${unit}`,
  "a11y.dialExact": (f: Fmt, label: string, probes: number) => `${label}: ${f.n(probes)} probes`,
  "a11y.dialNothing": (f: Fmt, percent: number) => `${f.n(percent)}%, nothing arrives`,
  "a11y.dialPercent": (f: Fmt, percent: number, sent: number, arriving: number, time: string) =>
    `${f.n(percent)}%, sends ${f.n(sent)}, about ${f.n(arriving)} arrive${time ? `, ${time} travel` : ""}`,
  "a11y.announceEvents": "Read out game events for screen readers",
  "focus.actions": "Actions",
  "focus.actionsFor": (_f: Fmt, body: string) => `Actions for ${body}`,
  "focus.targets": "Targets",
  "focus.targetsFor": (_f: Fmt, body: string) => `Targets for ${body}`,
  "focus.selectBody": (_f: Fmt, body: string) => `Select ${body}`,
  "focus.star": "Star",
  "focus.unstar": "Remove star",
  "focus.starBody": (_f: Fmt, body: string) => `Star ${body}`,
  "focus.unstarBody": (_f: Fmt, body: string) => `Remove star from ${body}`,
  "focus.starred": "starred",
  "focus.filter.starred": "Starred only",
  "focus.selectAll": (_f: Fmt, count: string, noun: string) => `Select all ${count} matching ${noun}`,
  "focus.deselectAll": (_f: Fmt, count: string, noun: string) => `Deselect all ${count} matching ${noun}`,
  "focus.showOnMap": (_f: Fmt, body: string) => `${body}, show on map`,
  "focus.filters": "Filter",
  "focus.filters.active": "Filter (on)",
  "focus.filter.search": "Id or name",
  "focus.filter.minProbes": "At least probes",
  "focus.filter.minLevel": "Level from",
  "focus.filter.maxLevel": "Level to",
  "focus.filter.galaxy": "Galaxy",
  "focus.filter.galaxyAny": "Any",
  "focus.filter.galaxyN": (_f: Fmt, id: string) => `Galaxy ${id}`,
  "focus.filter.auto": "Automation",
  "focus.filter.clear": "Clear filters",
  "focus.auto.any": "Any",
  "focus.auto.upgradeOn": "Auto-upgrade on",
  "focus.auto.upgradeOff": "Auto-upgrade off",
  "focus.auto.attackOn": "Auto-attack on",
  "focus.auto.attackOff": "Auto-attack off",
  "focus.auto.relayOn": "Relay on",
  "focus.auto.relayOff": "Relay off",
  "focus.count": (_f: Fmt, shown: string, total: string, noun: string) => `${shown} of ${total} ${noun}`,
  "focus.col.distance": "Dist.",
  "focus.bodies.noMatch": "Nothing matches the filter.",
  "focus.targets.note": "Targets near this body that have loaded on the map, nearest first.",
  "focus.targets.empty": "Nothing in reach has loaded yet.",
  "focus.targets.heading": "Targets",
  "focus.targets.count": (_f: Fmt, n: string) => `${n} targets listed`,
  "focus.rel.self": (_f: Fmt, kind: string) => `Your ${kind}`,
  "focus.rel.ally": (_f: Fmt, kind: string) => `Clan ${kind}`,
  "focus.rel.enemy": (_f: Fmt, kind: string) => `Enemy ${kind}`,
  "focus.rel.neutral": (_f: Fmt, kind: string) => `Neutral ${kind}`,
  "focus.target.garrison": (f: Fmt, probes: number) => `${f.n(probes)} probes`,
  "focus.target.distance": (f: Fmt, cells: number) => `${f.n(cells)} cells away`,
  "focus.target.travel": (_f: Fmt, time: string) => `${time} travel`,
  "focus.target.toll": (f: Fmt, pct: number) => `${f.n(pct)}% lost at the border`,
  "focus.target.outOfRange": "out of reach",
  "focus.target.takesIt": (f: Fmt, probes: number) => `${f.n(probes)} probes take it`,
  "focus.target.levelsUp": (f: Fmt, probes: number) => `${f.n(probes)} probes level it up`,
  "focus.target.send": "Send…",
  "focus.target.sendTo": (_f: Fmt, target: string) => `Send to ${target}`,

  // ── Moderation ────────────────────────────────────────────────────────────────────
  "panel.moderation": "Moderation",
  "mod.section": "Moderation",
  "mod.badge": "Mod",
  "mod.action": "Action",
  "mod.duration": "Duration",
  "mod.reason": "Reason (required)",
  "mod.needsSecond": "Needs a second moderator. It runs when another moderator approves it.",
  "mod.propose": "Propose",
  "mod.apply": "Apply",
  "mod.proposed": "Proposal sent. It runs when another moderator approves it.",
  "mod.done": "Done.",
  "mod.failed": "The moderation action failed.",
  "mod.removeDetail": "Everything this player holds goes neutral, their automations and clan membership go, and they are banned for good, along with their email address and device.",
  "mod.resetAutomationsDetail": "Deletes every relay and upgrade automation this player has and unschedules their Command Center presets.",
  "mod.kind.warn": "Warn",
  "mod.kind.deleteChat": "Delete message",
  "mod.kind.resetName": "Reset name",
  "mod.kind.mute": "Mute",
  "mod.kind.unmute": "Unmute",
  "mod.kind.ban": "Ban",
  "mod.kind.liftBan": "Lift ban",
  "mod.kind.resetAutomations": "Reset automations",
  "mod.kind.remove": "Remove from the game",
  "mod.kind.grant": "Made moderator",
  "mod.kind.revoke": "No longer moderator",
  "mod.kind.dismissReports": "Reports dismissed",
  "mod.kind.unknown": "Unknown action",
  "mod.proposals": "Waiting for a second moderator",
  "mod.noProposals": "Nothing waiting.",
  "mod.proposedBy": (_f: Fmt, name: string) => `Proposed by ${name}`,
  "mod.withdraw": "Withdraw",
  "mod.approve": "Approve",
  "mod.log": "Moderation log",
  "mod.noLog": "No moderation actions yet.",
  "mod.by": (_f: Fmt, name: string) => `by ${name}`,
  "mod.byTwo": (_f: Fmt, name: string, approver: string) => `by ${name}, approved by ${approver}`,
  "mod.owner": "the owner",
  "mod.delete": "Delete",
  "mod.deleteTitle": "Delete this message?",
  "mod.chatDeleteReason": "Chat rules",
  "ban.title": "You are banned",
  "ban.permanent": "You have been removed from the game.",
  "ban.until": (_f: Fmt, left: string) => `Your ban ends in ${left}.`,
  "ban.device": "This account or device can no longer play.",
  "ban.reason": (_f: Fmt, reason: string) => `Reason: ${reason}`,
  "ban.automationsRun": "Your automations keep running while you are banned.",
  "warning.title": "Warning from a moderator",
  "warning.dismiss": "Understood",
  "player.removed": "Removed from the game",
  "player.bannedFor": (_f: Fmt, left: string) => `Banned, ends in ${left}`,
  "player.mutedFor": (_f: Fmt, left: string) => `Muted, ends in ${left}`,
  "chat.muted": (_f: Fmt, left: string) => `You are muted. Ends in ${left}.`,
  "fail.chatMuted": "You are muted and cannot post in chat.",
  "fail.banned": "You are banned.",
  "mod.reports": "Reports",
  "mod.noReports": "No open reports.",
  "mod.reportCount": (f: Fmt, n: number) => f.plural(n, `${f.n(n)} report`, `${f.n(n)} reports`),
  "mod.openCard": "Open card",
  "mod.dismiss": "Dismiss",
  "mod.dismissReason": "Reviewed, no action",
  "report.button": "Report",
  "report.title": (_f: Fmt, name: string) => `Report ${name}`,
  "report.detail": "Only moderators see reports. A moderator acting on this player, or dismissing the report, closes it.",
  "report.category": "Reason",
  "report.text": "What happened (optional)",
  "report.send": "Send report",
  "report.sent": "Report sent to the moderators.",
  "report.failed": "The report could not be sent.",
  "report.already": "You have reported this player.",
  "report.cat.cheating": "Cheating or botting",
  "report.cat.chat": "Abusive chat",
  "report.cat.name": "Offensive name",
  "report.cat.griefing": "Griefing",
  "report.cat.other": "Other",
  "report.cat.automatic": "Automatic: rate limit",

  // ── Page title ────────────────────────────────────────────────────────────────────
  "a11y.pageTitle": "Play Swarm MMO",

  // ── Onboarding and HUD redesign ───────────────────────────────────────────────
  "hud.resources": "Resources",
  "hud.creditsTitle": "Credits",
  "hud.probesTitle": "Probes on all your planets, and how many they make per minute",
  "hud.planetsTitle": "Planets you own",
  "hud.perMinute": (_f: Fmt, rate: string) => `+${rate}/min`,
  "rim.empire": "Empire",
  "rim.social": "Social",
  "topbar.empire": "Empire",
  "topbar.social": "Chat and clan",
  "panel.expandSheet": "Show the panel full height",
  "panel.fullscreen": "Fullscreen",
  "panel.exitFullscreen": "Exit fullscreen",
  "panel.collapseSheet": "Show less of the panel",
  "goal.aria": (_f: Fmt, goal: string, progress: string) => `Next goal: ${goal}, ${progress}. Show all quests`,
  "goal.ariaPlain": (_f: Fmt, goal: string) => `Next goal: ${goal}. Show all quests`,
  "quest.conquerPlanet.goal": "Take the marked planet",
  "quest.expand.goal": "Take more planets",
  "quest.gather.goal": "Send probes between two of your planets",
  "quest.upgradePlanet.goal": "Gather probes to upgrade a planet",
  "quest.conquerSun.goal": "Take a sun",
  "quest.toast.rewardNext": (_f: Fmt, reward: string, next: string) => `${reward}. Next: ${next}`,
  "help.title": "How to play",
  "help.replayTour": "Replay the HUD tour",
  "help.fullGuide": "Full guide",
  "help.tab.basics": "Basics",
  "help.tab.touch": "Touch",
  "help.tab.keys": "Keyboard",
  "help.basics.garrison.title": "Garrison",
  "help.basics.garrison": "The big number on a planet is its garrison, the probes defending it. The small number under it is the planet's level.",
  "help.basics.take.title": "Taking a planet",
  "help.basics.take": "Send more probes than its garrison. They fight on arrival, and whatever is left becomes the new garrison.",
  "help.basics.send.title": "Sending",
  "help.basics.send": "Drag from one of your planets to a target, pick the number of probes on the ring, then press Send. On a touchscreen you can also tap your planet, choose Send and tap the target.",
  "help.basics.produce.title": "Production",
  "help.basics.produce": "Every planet you own makes as many probes per minute as its level. The bar at the top adds them all up.",
  "help.basics.upgrade.title": "Upgrading",
  "help.basics.upgrade": "Gather probes on one planet, tap or click it and pick Upgrade. The menu shows the price and how long until the planet can pay it. A higher level produces faster.",
  "help.basics.suns.title": "Suns",
  "help.basics.suns": "Probes that reach a sun turn into super-probes, and the rest is lost, so taking one needs a large swarm. Your tech upgrades apply to all your planets and swarms, wherever they are.",
  "help.touch.tapPlanet": "Tap your planet: its menu, with Send, Upgrade and Select.",
  "help.touch.drag": "Drag from your planet to another body: the send dial opens.",
  "help.touch.dial": "On the dial, turn the handle or tap the ring to set how many probes, then press Send.",
  "help.touch.pan": "Drag on empty space: move the map.",
  "help.touch.clear": "Double-tap empty space: clear the selection, or cancel a pending Send.",
  "help.touch.pinch": "Pinch: zoom.",
  "help.touch.select": "Select on, then drag a box: pick several planets and send from all of them.",
  "help.touch.back": "Lost on the map? Open Empire and press Quick focus to jump back to your planets.",
  "tour.resources": "Your credits, the probes on all your planets with how many they make per minute, and how many planets you own.",
  "tour.goal": "Your next goal. Tap it for every quest and its instructions.",
  "tour.empire": "Empire lists your planets and what is on its way. Select several there to send from all of them at once.",
  "tour.help": "Help has the basics, every touch gesture and every key, without leaving the game.",
  "tour.count": (f: Fmt, i: number, n: number) => `${f.n(i)} of ${f.n(n)}`,
  "tour.skip": "Skip tour",
  "tour.next": "Next",
  "tour.done": "Done",
  "dial.ofStock": (_f: Fmt, stock: string) => `of ${stock}`,
  "dial.summaryRepeat": (_f: Fmt, v: string, unit: string) => `Sends its stock here every time it reaches ${v} ${unit}.`,
  "dial.nothingArrives": "Nothing would arrive",
  "dial.arrives": (_f: Fmt, n: string, time: string) => `${n} arrive in ${time}`,
  "dial.arrivesNow": (_f: Fmt, n: string) => `${n} arrive`,
  "dial.takesIt": "Takes it",
  "dial.levelsUp": "Levels it up",
  "dial.notEnough": "Not enough",
  "dial.needs": (_f: Fmt, n: string) => `Send at least ${n}`,
  "dial.repeat": "Repeat",
  "dial.repeatTitle": "Keep sending here from these planets every time they build up enough",
  "map.tagTarget": "Target",
  "map.tagYou": "You",
  "coach.firstSend": "This is your planet. Drag from it to the Target, release, then press Send or Enter.",
  "coach.firstSendTouch": "This is your planet. Drag from it to the Target, lift your finger, then press Send. Or tap it, choose Send and tap the Target.",
  "coach.hide": "Hide",
  "toast.startOnYours": "A send starts on one of your planets, the one marked You.",
  "radial.autoUpgrade": "Auto-upgrade",
  "radial.upgradeEta": (f: Fmt, minutes: number) => `about ${f.n(minutes)} min at the current rate`,
  "radial.upgradeNever": "not producing",
  "logs.where": (f: Fmt, x: number, y: number) => `at ${f.n(x)}, ${f.n(y)}`,
  "logs.show": "Show",
  "select.barHint": "Drag across your planets to select them",
  "select.barAdd": "Add to selection",
  "select.barDone": "Done",
  "away.title": (f: Fmt, minutes: number) => `Away for ${minutes < 60 ? `${f.n(minutes)} min` : `${f.n(Math.floor(minutes / 60))} h ${f.n(minutes % 60)} min`}`,
  "away.produced": (_f: Fmt, n: string) => `Your planets made about ${n} probes`,
  "away.taken": (f: Fmt, n: number) => `Taken: ${f.n(n)}`,
  "away.lost": (f: Fmt, n: number) => `Lost: ${f.n(n)}`,
  "away.attacked": (f: Fmt, n: number) => `Attacks on you: ${f.n(n)}, none taken anything`,
  "away.quiet": "Nobody attacked you.",
  "away.nextGoal": (_f: Fmt, goal: string) => `Next: ${goal}`,
};

/** The noun the Command Center summary counts, for the subject it ran against. */
function subjectNoun(f: Fmt, subject: string, count: number): string {
  if (subject === "sun") return en["noun.sun"](f, count);
  if (subject === "blackhole") return en["noun.blackhole"](f, count);
  if (subject === "base") return en["noun.base"](f, count);
  return en["noun.planet"](f, count);
}
