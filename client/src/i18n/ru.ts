// Русская версия каталога. Черновой перевод, готовится к проверке носителем языка.
//
// Типизирована как `Catalog`, поэтому компилятор сообщает о каждом пропущенном и каждом
// придуманном ключе. Канонической схемой остаётся английская версия в en.ts.
//
// Числа форматируются как ru-RU: группировка обычным пробелом (12 400), см. bcp47 в
// locale.ts.
//
// Как и en.ts: без React, без window. client/server.ts загружает этот файл в Node для
// сборки push-уведомлений.
import { MAX_LEVEL } from "../constants.js";
import type { Fmt } from "./format.js";
import { techNameKey } from "../techTree.js";
import type { Catalog } from "./types.js";

/** Plural form of "слот" for a count: one, few, many. */
const SLOT = (f: Fmt, n: number): string => {
  const cat = f.pluralCat(n);
  return cat === "one" ? "слот" : cat === "few" ? "слота" : "слотов";
};

export const ru: Catalog = {
  // ── Существительные ────────────────────────────────────────────────────────────
  // По одному ключу на каждое считаемое понятие. В русском три формы множественного
  // числа (1 / 2-4 / 5+), поэтому здесь используется f.pluralCat вместо f.plural.
  "noun.planet": (f: Fmt, n: number) => {
    const cat = f.pluralCat(n);
    return cat === "one" ? "планета" : cat === "few" ? "планеты" : "планет";
  },
  "noun.sun": (f: Fmt, n: number) => {
    const cat = f.pluralCat(n);
    return cat === "one" ? "солнце" : cat === "few" ? "солнца" : "солнц";
  },
  "noun.blackhole": (f: Fmt, n: number) => {
    const cat = f.pluralCat(n);
    return cat === "one" ? "чёрная дыра" : cat === "few" ? "чёрные дыры" : "чёрных дыр";
  },
  "noun.base": (f: Fmt, n: number) => {
    const cat = f.pluralCat(n);
    return cat === "one" ? "база" : cat === "few" ? "базы" : "баз";
  },
  "noun.comet": (f: Fmt, n: number) => {
    const cat = f.pluralCat(n);
    return cat === "one" ? "метеорит" : cat === "few" ? "метеорита" : "метеоритов";
  },
  "noun.probe": (f: Fmt, n: number) => {
    const cat = f.pluralCat(n);
    return cat === "one" ? "зонд" : cat === "few" ? "зонда" : "зондов";
  },
  "noun.superProbe": (f: Fmt, n: number) => {
    const cat = f.pluralCat(n);
    return cat === "one" ? "суперзонд" : cat === "few" ? "суперзонда" : "суперзондов";
  },
  "noun.megaprobe": (f: Fmt, n: number) => {
    const cat = f.pluralCat(n);
    return cat === "one" ? "мегазонд" : cat === "few" ? "мегазонда" : "мегазондов";
  },
  "noun.credit": (f: Fmt, n: number) => {
    const cat = f.pluralCat(n);
    return cat === "one" ? "кредит" : cat === "few" ? "кредита" : "кредитов";
  },
  "noun.member": (f: Fmt, n: number) => {
    const cat = f.pluralCat(n);
    return cat === "one" ? "участник" : cat === "few" ? "участника" : "участников";
  },

  // ── Подписи на ободе круглых кнопок ────────────────────────────────────────────
  // Не длиннее 9 символов: подпись идёт по нижнему краю круглой кнопки и не переносится
  // и не обрезается. См. limits.ts; i18n.test.ts проверяет это для каждой локали.
  "rim.help": "Помощь",
  "rim.focus": "Фокус",
  "rim.ranks": "Рейтинг",
  "rim.clan": "Клан",
  "rim.tech": "Техника",
  "rim.command": "Штаб",
  "rim.skins": "Скины",
  "rim.logs": "Журнал",
  "rim.chat": "Чат",
  "rim.account": "Профиль",

  // ── Подсказки на тех же кнопках ────────────────────────────────────────────────
  // Не ограничены по длине, поэтому могут говорить больше, чем подпись на ободе.
  "topbar.help": "Как играть",
  "topbar.focus": "Фокус",
  "topbar.ranks": "Таблица лидеров",
  "topbar.clan": "Клан",
  "topbar.tech": "Технологии",
  "topbar.command": "Командный центр",
  "topbar.skins": "Настройка",
  "topbar.logs": "Журнал событий",
  "topbar.chat": "Чат",
  "topbar.account": "Аккаунт",

  // ── Заголовки панелей ───────────────────────────────────────────────────────────
  "panel.logs": "Журнал",
  "panel.chat": "Чат",
  "logs.empty": "Пока нет событий",
  "logs.push": "Push-уведомления",
  "logs.subscriptions": "Подписки",
  "logs.group.planets": "Планеты",
  "logs.group.suns": "Солнца",
  "logs.group.blackHoles": "Чёрные дыры",
  "logs.group.clan": "Клан",
  "logs.group.other": "Прочее",

  // ── Панель фокуса ───────────────────────────────────────────────────────────────
  "panel.focus": "Фокус",
  // ── Recording ──
  "panel.record": "Запись",
  "rim.record": "Запись",
  "canvas.recordHelp": "Записать клип карты (V)",
  "record.frame": "Кадр",
  "record.aspect.portrait": "Вертикально 9:16",
  "record.aspect.landscape": "Горизонтально 16:9",
  "record.aspect.square": "Квадрат",
  "record.length": "Длина",
  "record.camera": "Камера",
  "record.cam.manual": "Вручную",
  "record.cam.director": "Режиссёр",
  "record.cam.follow": "Выбранное",
  "record.cam.nextLaunch": "Следующий запуск",
  "record.cam.waiting": "Ждёт вашего следующего запуска",
  "record.scope.mine": "Моя сторона",
  "record.scope.all": "Все",
  "record.kind.fight": "Бои",
  "record.kind.blackHole": "Чёрные дыры",
  "record.kind.meteorite": "Метеориты",
  "record.kind.base": "Нейтральные базы",
  "record.upcoming": "Скоро прибудут",
  "record.upcoming.empty": "Рядом нет атак в полёте",
  "record.move": "Движение камеры",
  "record.move.start": "Задать начало",
  "record.move.end": "Задать конец",
  "record.move.play": "Запустить",
  "record.captions": "Подписи",
  "record.start": "Записать",
  "record.stop": "Стоп",
  "record.buffer": "Хранить последнюю минуту",
  "record.clip": "Клип",
  "record.share": "Поделиться",
  "record.download": "Скачать",
  "record.discard": "Удалить",
  "record.unsupported": "Этот браузер не может записывать карту.",
  "record.shareText": "Swarm, бесплатная космическая стратегия. Присоединяйся:",
  "cine.blackHole": "Чёрная дыра",
  "cine.meteorite": "Метеорит",
  "cine.base": "Нейтральная база",
  "record.seconds": (_f: Fmt, n: number) => `${n} с`,
  "record.upcoming.row": (f: Fmt, probes: number, ms: number) => `зонды: ${f.compact(probes)}, ${Math.ceil(ms / 1000)} с`,
  "record.elapsed": (_f: Fmt, s: number, total: number) => `${s} / ${total} с`,
  "focus.quickFocus": "Быстрый фокус",
  "focus.section.bodies": "Мои объекты",
  "focus.section.movements": "Перемещения",
  "focus.bodies.empty": "Пока пусто",
  "focus.movements.empty": "Ничего нет в пути",
  "focus.col.eta": "Прибытие",
  "focus.movement.attack": "Атаки",
  "focus.movement.move": "Перемещение",
  "focus.movement.support": "Поддержка",
  "focus.movement.incomingSupport": "Входящая поддержка",
  "focus.movement.incomingAttack": "Входящие атаки",
  "focus.tab.comet": "Метеориты",

  // ── Командный центр ─────────────────────────────────────────────────────────────
  // Субъекты.
  "cc.subject.planet": "Планеты",
  "cc.subject.sun": "Солнца",
  "cc.subject.blackhole": "Чёрные дыры",
  "cc.subject.base": "Базы",

  // Фильтры.
  "cc.filter.probes_gt.planet": "зондов >",
  "cc.filter.probes_gt.sun": "суперзондов >",
  "cc.filter.probes_gt.blackhole": "мегазондов >",
  "cc.filter.probes_gt.base": "суперзондов >",
  "cc.filter.probes_gt.operand0": "больше чем",
  "cc.filter.probes_lt.planet": "зондов <",
  "cc.filter.probes_lt.sun": "суперзондов <",
  "cc.filter.probes_lt.blackhole": "мегазондов <",
  "cc.filter.probes_lt.base": "суперзондов <",
  "cc.filter.probes_lt.operand0": "меньше чем",
  "cc.filter.in_galaxy": "в галактике",
  "cc.filter.in_galaxy.operand0": "галактика",
  "cc.filter.within_radius": "в пределах расстояния от точки",
  "cc.filter.within_radius.operand0": "центр x",
  "cc.filter.within_radius.operand1": "центр y",
  "cc.filter.within_radius.operand2": "расстояние",
  "cc.filter.within_radius.unit2": "клеток сетки",
  "cc.filter.level_gt": "уровень >",
  "cc.filter.level_gt.operand0": "выше",
  "cc.filter.level_lt": "уровень <",
  "cc.filter.level_lt.operand0": "ниже",
  "cc.filter.level_eq": "уровень =",
  "cc.filter.level_eq.operand0": "ровно",
  "cc.filter.max_level": (_f: Fmt) => `на максимальном уровне (${MAX_LEVEL})`,
  "cc.filter.not_max_level": "ниже максимального уровня",
  "cc.filter.can_upgrade": "хватает ресурсов на улучшение",
  "cc.filter.has_upgrade_auto": "есть автоулучшение",
  "cc.filter.no_upgrade_auto": "нет автоулучшения",
  "cc.filter.has_attack_auto.planet": "есть автоматизация зондов",
  "cc.filter.has_attack_auto.sun": "есть автоматизация суперзондов",
  "cc.filter.no_attack_auto.planet": "нет автоматизации зондов",
  "cc.filter.no_attack_auto.sun": "нет автоматизации суперзондов",
  "cc.filter.auto_targets_same_tier.planet": "автоматизация нацелена на планету",
  "cc.filter.auto_targets_same_tier.sun": "автоматизация нацелена на солнце",
  "cc.filter.auto_targets_upper_tier.planet": "автоматизация нацелена на солнце",
  "cc.filter.auto_targets_upper_tier.sun": "автоматизация нацелена на чёрную дыру",
  "cc.filter.auto_threshold_gt": "порог автоматизации >",
  "cc.filter.auto_threshold_gt.operand0": "выше",
  "cc.filter.auto_threshold_lt": "порог автоматизации <",
  "cc.filter.auto_threshold_lt.operand0": "ниже",
  "cc.filter.no_automation": "простаивает (нет автоматизации)",
  "cc.filter.near_friendly_sun": "в радиусе дружественного солнца или базы",
  "cc.filter.not_near_friendly_sun": "вне радиуса дружественного солнца или базы",
  "cc.filter.under_attack": "под атакой",
  "cc.filter.planets_in_radius_gt": "ваших планет в радиусе >",
  "cc.filter.planets_in_radius_gt.operand0": "больше чем",
  "cc.filter.owner_mine": "ваши",
  "cc.filter.owner_neutral": "нейтральные",
  "cc.filter.owner_hostile": "в чужих руках",
  "cc.filter.collapse_ready": "готова к разрушению",
  "cc.filter.sun_control_gte": "контроль над солнцем ≥",
  "cc.filter.sun_control_gte.operand0": "не менее",
  "cc.filter.sun_control_gte.unit0": "%",
  "cc.filter.near_trigger": "рядом с событием, в пределах",
  "cc.filter.near_trigger.operand0": "расстояние",

  // Действия.
  "cc.action.set_upgrade_auto": "Включить автоулучшение",
  "cc.action.clear_upgrade_auto": "Выключить автоулучшение",
  "cc.action.upgrade_once": "Улучшить на один уровень",
  "cc.action.upgrade_max": "Улучшить, насколько хватит ресурсов",
  "cc.action.upgrade_base_once": "Улучшить на один уровень",
  "cc.action.upgrade_base_max": "Улучшить, насколько хватит ресурсов",
  "cc.action.clear_attack_auto": "Убрать автоматизацию зондов",
  "cc.action.relay_nearest_sun": "Автоматизировать на ближайшее дружественное солнце",
  "cc.action.relay_nearest_sun.operand": "порог",
  "cc.action.relay_picked_target": "Автоматизировать на выбранную цель",
  "cc.action.relay_picked_target.operand": "порог",
  "cc.action.send_nearest_sun": "Отправить зонды на ближайшее дружественное солнце",
  "cc.action.send_nearest_sun.operand": "доля",
  "cc.action.send_nearest_sun.unit": "%",
  "cc.action.send_picked_target": "Отправить зонды на выбранную цель",
  "cc.action.send_picked_target.operand": "доля",
  "cc.action.send_picked_target.unit": "%",
  "cc.action.send_nearest_neutral_planet": "Отправить зонды на ближайшую нейтральную планету",
  "cc.action.send_nearest_neutral_planet.operand": "доля",
  "cc.action.send_nearest_neutral_planet.unit": "%",
  "cc.action.send_nearest_neutral_sun": "Отправить зонды на ближайшее нейтральное солнце",
  "cc.action.send_nearest_neutral_sun.operand": "доля",
  "cc.action.send_nearest_neutral_sun.unit": "%",
  "cc.action.send_nearest_player_planet":
    "Отправить зонды на ближайшую планету выбранного игрока",
  "cc.action.send_nearest_player_planet.operand": "доля",
  "cc.action.send_nearest_player_planet.unit": "%",
  "cc.action.relay_black_hole": "Автоматизировать на чёрную дыру галактики",
  "cc.action.relay_black_hole.operand": "порог",
  "cc.action.relay_picked_sun": "Автоматизировать на выбранное солнце",
  "cc.action.relay_picked_sun.operand": "порог",
  "cc.action.clear_relay": "Убрать автоматизацию суперзондов",
  "cc.action.send_black_hole": "Отправить суперзонды к чёрной дыре галактики",
  "cc.action.send_black_hole.operand": "доля",
  "cc.action.send_black_hole.unit": "%",
  "cc.action.send_picked_sun": "Отправить суперзонды на выбранное солнце",
  "cc.action.send_picked_sun.operand": "доля",
  "cc.action.send_picked_sun.unit": "%",
  "cc.action.send_nearest_neutral_sun_from_sun":
    "Отправить суперзонды на ближайшее нейтральное солнце",
  "cc.action.send_nearest_neutral_sun_from_sun.operand": "доля",
  "cc.action.send_nearest_neutral_sun_from_sun.unit": "%",
  "cc.action.select_on_map": "Выбрать на карте",
  "cc.action.notify": "Уведомить меня",
  "cc.action.notify.operand": "совпадений не меньше",
  "cc.action.send_trigger_target": "Отправить к телу события",
  "cc.action.send_trigger_target.operand": "отправить",
  "cc.action.send_trigger_target.unit": "%",
  "cc.trigger.only": "Запускается только по триггеру: сохраните запрос и выберите событие в списке шаблонов.",
  "cc.trigger.planet_incoming": "Атака летит к планете",
  "cc.trigger.planet_attacked": "Планета атакована",
  "cc.trigger.planet_lost": "Планета потеряна",
  "cc.trigger.sun_incoming": "Атака летит к солнцу",
  "cc.trigger.sun_attacked": "Солнце атаковано",
  "cc.targetPlayer.label": "целевой игрок",
  "cc.targetPlayer.placeholder": "выберите игрока",

  // Сообщения Командного центра.
  "cc.error.tooManyFilters": (f: Fmt, max: string) => `Не более ${f.n(+max)} фильтров.`,
  "cc.error.unknownFilter": "Неизвестный фильтр.",
  "cc.error.filterWrongSubject": "Этот фильтр не подходит для данного типа объектов.",
  "cc.error.filterMissingValue": "У фильтра не указано значение.",
  "cc.error.filterNeedsNumber": (_f: Fmt, label: string) => `${label}: нужно число.`,
  "cc.error.operandRange": (f: Fmt, label: string, min: string, max: string) =>
    `${label}: от ${f.n(+min)} до ${f.n(+max)}.`,
  "cc.error.duplicateFilter": "Этот фильтр уже добавлен в список.",
  "cc.error.contradictoryFilters": "Эти два фильтра противоречат друг другу.",
  "cc.error.requiresFilter": (_f: Fmt, label: string) => `Сначала добавьте «${label}».`,
  "cc.error.emptyRange": "Ни один объект не подходит под этот диапазон.",
  "cc.error.unknownAction": "Неизвестное действие.",
  "cc.error.actionWrongSubject": "Это действие не подходит для данного типа объектов.",
  "cc.error.pickSun": "Выберите солнце на карте.",
  "cc.error.pickPlayer": "Выберите игрока.",
  "cc.error.pickTarget": "Выберите цель на карте.",

  // Обвязка панели Командного центра.
  "cc.section.filter": "Фильтр",
  "cc.section.action": "Действие",
  "cc.selectOnMap": "Объекты",
  "cc.viewCentre": "Центр экрана",
  "cc.readout.point": (f: Fmt, x: string, y: string) => `по центру ${f.n(+x)}, ${f.n(+y)}`,
  "cc.readout.galaxy": (f: Fmt, id: string) => `галактика №${f.n(+id)}`,
  "cc.galaxyInView": "Видимая галактика",
  "cc.checkingWithServer": "Проверка на сервере…",
  "cc.pickOneBody": "Сначала выберите на карте ровно одну планету или одно солнце.",
  "cc.verifyToRent": "Подтвердите почту, чтобы арендовать Командный центр.",
  "cc.chooseFilter": "Выберите фильтр",
  "cc.removeFilter": (_f: Fmt, label: string) => `Убрать ${label}`,
  "cc.noFilters": (_f: Fmt, subject: string) => `Без фильтров: все ваши ${subject}.`,
  "cc.selectedOnMap": (f: Fmt, n: string, subject: string) =>
    `${f.n(+n)} ${subject} выбрано на карте.`,
  "cc.running": (f: Fmt, action: string, n: string, subject: string) =>
    `Выполняется «${action}»: ${f.n(+n)} ${subject}.`,
  "cc.confirmDetail": (f: Fmt, action: string, changed: string, matched: string, subject: string) =>
    `${action}: изменится ${f.n(+changed)} из ${f.n(+matched)} подходящих ${subject}.`,

  // CPU: пул, который тратит команда, и почему кнопка «Применить» неактивна.
  "cc.cpu.label": "CPU",
  "cc.cpu.pool": (f: Fmt, cpu: number, max: number) => `${f.n(cpu)} / ${f.n(max)}`,
  "cc.cpu.rate": (f: Fmt, perMin: number) => `+${f.n(perMin)}/мин`,
  "cc.watch.cost": (f: Fmt, cpu: number) => `${f.n(cpu)} CPU за проверку`,
  "cc.cpu.cost": (f: Fmt, each: number, n: number, noun: string, total: number) =>
    `${f.n(each)} CPU за шт. · ${f.n(n)} ${noun} · ${f.n(total)} CPU`,
  "cc.cpu.costHostile": (f: Fmt, n: number, noun: string, hostile: number, total: number) =>
    `${f.n(n)} ${noun} · ${f.n(hostile)} против других игроков · ${f.n(total)} CPU`,
  "cc.cpu.short": (f: Fmt, needed: number, have: number) =>
    `Не хватает CPU: нужно ${f.n(needed)}, доступно ${f.n(have)}.`,
  "cc.cpu.ready": (f: Fmt, minutes: number) => {
    // "через" требует винительного падежа: для 1 нужна форма "минуту", а не "минута".
    const cat = f.pluralCat(minutes);
    const noun = cat === "one" ? "минуту" : cat === "few" ? "минуты" : "минут";
    return `Будет готово через ${f.n(minutes)} ${noun}.`;
  },
  "cc.cpu.narrow": "Даже полного пула на это не хватит. Сузьте фильтр или разрешите частичное выполнение.",
  "cc.cpu.partial": (f: Fmt, fit: number, total: number, _noun: string, needed: number, have: number) =>
    `Выполнится для ${f.n(fit)} из ${f.n(total)}: нужно ${f.n(needed)} CPU, доступно ${f.n(have)}.`,
  "cc.allowPartial": "Разрешить частичное выполнение",
  "cc.rentToApply": "Арендуйте Командный центр, чтобы применить команду.",
  "cc.boost.active": (f: Fmt, mult: number, ms: number) => `Восстановление x${f.n(mult)}, осталось ${f.duration(ms)}`,
  "cc.boost.buy": (f: Fmt, mult: number, hours: number, credits: number) =>
    `Восстановление x${f.n(mult)} на ${f.n(hours)} ч · ${f.n(credits)} кредитов`,
  "cc.boost.extend": (f: Fmt, hours: number, credits: number) => `Продлить на ${f.n(hours)} ч · ${f.n(credits)} кредитов`,
  "cc.boost.buyDetail": (f: Fmt, mult: number, hours: number, credits: number) =>
    `${f.n(credits)} кредитов за ${f.n(hours)} ${ruHours(f, hours)} восстановления CPU с множителем x${f.n(mult)}. Размер пула не меняется.`,
  "cc.boost.extendDetail": (f: Fmt, hours: number, credits: number) =>
    `${f.n(credits)} кредитов добавляют ${f.n(hours)} ${ruHours(f, hours)} к действующему ускорению.`,

  // Сохранённые запросы.
  "cc.preset.section": "Шаблоны",
  "cc.preset.name": "Название шаблона",
  "cc.preset.save": "Сохранить",
  "cc.preset.saved": (_f: Fmt, name: string) => `Сохранено как «${name}».`,
  "cc.preset.saveFailed": (_f: Fmt, name: string) => `Не удалось сохранить «${name}».`,
  "cc.preset.delete": (_f: Fmt, name: string) => `Удалить ${name}`,
  "cc.preset.full": (f: Fmt, max: number) =>
    `Сохранено шаблонов: ${f.n(max)}. Удалите один или сохраните поверх уже существующего названия.`,
  "cc.preset.every": (f: Fmt, minutes: number) => `Каждые ${f.n(minutes)} мин`,
  "cc.preset.nextRun": (f: Fmt, ms: number) => `следующий запуск через ${f.duration(ms)}`,
  "cc.preset.minutesUnit": "мин",
  "cc.preset.schedule": "Расписание",
  "cc.preset.scheduleFor": (_f: Fmt, name: string) => `Расписание для ${name}`,
  "cc.preset.scheduleMinutes": (_f: Fmt, name: string) => `Минут между запусками ${name}`,
  "cc.preset.stop": "Остановить",
  "cc.preset.stopFor": (_f: Fmt, name: string) => `Остановить расписание ${name}`,
  "cc.preset.scheduleFailed": (_f: Fmt, name: string) => `Не удалось запланировать «${name}».`,
  "cc.preset.status.watched": (f: Fmt, n: number, at: number) =>
    `Последняя проверка ${f.ago(at)}: совпадений ${f.n(n)}.`,
  "cc.preset.status.watchedMet": (f: Fmt, n: number, at: number) =>
    `Последняя проверка ${f.ago(at)}: совпадений не меньше ${f.n(n)}.`,
  "cc.preset.watch.email": "Также присылать письмо",
  "cc.preset.watch.emailFailed": (_f: Fmt, name: string) => `Не удалось изменить письма для «${name}».`,
  "cc.preset.watch.alerted": (f: Fmt, at: number) => `Последнее уведомление ${f.ago(at)}.`,
  "cc.preset.watch.quiet": (f: Fmt, at: number, ms: number) =>
    `Последнее уведомление ${f.ago(at)}. Молчит ещё ${f.duration(ms)}.`,
  "cc.preset.status.noTarget": (f: Fmt, at: number) =>
    `Последний запуск ${f.ago(at)}: пропущен, тела, где произошло событие, больше нет.`,
  "cc.preset.runsFor": (_f: Fmt, name: string) => `Когда запускается ${name}`,
  "cc.preset.runs.timer": "По расписанию",
  "cc.preset.trigger.quiet": (f: Fmt, ms: number) => `игнорирует события ещё ${f.duration(ms)}`,
  "cc.preset.triggerFailed": (_f: Fmt, name: string) => `Не удалось изменить, когда запускается «${name}».`,
  "cc.preset.status.ran": (f: Fmt, changed: number, at: number) =>
    `Последний запуск ${f.ago(at)}: изменено ${f.n(changed)}.`,
  "cc.preset.status.partial": (f: Fmt, changed: number, at: number) =>
    `Последний запуск ${f.ago(at)}: изменено ${f.n(changed)}, остановлен, когда закончился CPU. Следующий продолжит с этого места.`,
  "cc.preset.partialMarker": "частично",
  "cc.preset.status.noCpu": (f: Fmt, at: number) =>
    `Последний запуск ${f.ago(at)}: пропущен, не хватило CPU.`,
  "cc.preset.status.rentLapsed": (f: Fmt, at: number) =>
    `Последний запуск ${f.ago(at)}: пропущен, подписка истекла. Запуски возобновятся после продления.`,
  "cc.preset.status.busy": (f: Fmt, at: number) =>
    `Последний запуск ${f.ago(at)}: пропущен, предыдущий запуск ещё выполнялся.`,
  "cc.preset.status.invalid": (f: Fmt, at: number) =>
    `Расписание остановлено ${f.ago(at)}: этот запрос больше нельзя выполнить.`,

  // Список совпадений и подпись рядом с выбранной на карте целью.
  "cc.matchesCount": (f: Fmt, total: number) => `Совпадения (${f.n(total)})`,
  "cc.col.id": "ID",
  "cc.col.level": "Уровень",
  "cc.col.probes": "Гарнизон",
  "cc.sortBy": (_f: Fmt, column: string) => `Сортировать по: ${column}`,
  "cc.noTarget": "нет цели",
  "cc.targetPlanet": (f: Fmt, id: number) => `планета №${f.n(id)}`,
  "cc.targetSun": (f: Fmt, id: number) => `солнце №${f.n(id)}`,

  // ── Панели: рейтинг, игрок, чат, задания, техника ──────────────────────────────
  "panel.leaderboard": "Таблица лидеров",
  "panel.player": "Игрок",
  "panel.tech": "Технологии",
  "ranks.tabPlayers": "Игроки",
  "ranks.tabClans": "Кланы",
  "ranks.player": "Игрок",
  "ranks.clan": "Клан",
  "ranks.energy": "Энергия",
  "ranks.members": "Участники",
  "ranks.noPlayers": "Пока нет игроков",
  "ranks.noClans": "Пока нет кланов",
  "player.guest": "Гость",

  "chat.empty": "Пока нет сообщений",
  "chat.placeholderClan": "Сообщение клану...",
  "chat.placeholderGlobal": "Введите сообщение...",

  // ── Патчноуты ───────────────────────────────────────────────────────────────────
  "patchNotes.heading": "Патч-ноуты",
  "patchNotes.readAll": "Все патч-ноуты",

  // ── Советы при загрузке ─────────────────────────────────────────────────────────
  // Один из них показывается случайно при каждой загрузке. Реестр в tips.ts решает,
  // какой применим, и передаёт цифры; здесь не повторяется ни одна константа баланса.
  "tips.heading": "Совет",
  "tips.next": "Следующий совет",
  "tips.dontShow": "Больше не показывать",
  "tips.sendModifiers.title": "Отправка без кольца",
  "tips.sendModifiers.body":
    "Удерживайте цифру во время перетаскивания, чтобы пропустить кольцо: от 1 до 9 отправляют от 10% до 90% гарнизона, 0 отправляет всё. Удерживайте C, чтобы отправить ровно столько, сколько нужно для захвата цели.",
  "tips.automation.title": "Постоянные приказы",
  "tips.automation.body":
    "Удерживайте ПРОБЕЛ во время перетаскивания, чтобы задать автоматизацию вместо разового запуска. После этого источник сам атакует цель, как только превысит порог.",
  "tips.boxSelect.title": "Выбор нескольких планет",
  "tips.boxSelect.body":
    "B переключает рамочное выделение, и рамка, нарисованная в этом режиме, заменяет текущий выбор, если не удерживать Shift. Ctrl или Cmd с перетаскиванием рисуют рамку без включения режима и всегда добавляют к выбору.",
  "tips.pan.title": "Перемещение камеры",
  "tips.pan.body":
    "WASD или стрелки перемещают камеру. Прокрутка масштабирует, как и клавиши + и -. Во время перетаскивания для запуска камеру двигает и курсор, подведённый к краю экрана.",
  "tips.touch.title": "Управление касанием",
  "tips.touch.body": "Коснитесь объекта, чтобы открыть его меню, и задержите палец на нём, чтобы открыть меню или карточку владельца даже при выделении. Проведите от своей планеты или солнца к цели и нажмите «Отправить» на кольце; отведите палец от кольца, чтобы отменить выбор цели. При выделении касание своих объектов добавляет или убирает их. Рамка и Рамка+ рисуют выделение; двумя пальцами меняется масштаб.",
  "tips.install.title": "Установить как приложение",
  "tips.install.body":
    "Добавьте SWARM на главный экран. Игра открывается в полноэкранном режиме, без элементов интерфейса браузера.",
  "tips.invite.title": "Приглашайте друзей за кредиты",
  "tips.invite.body": (f: Fmt, reward: number, energy: number) =>
    `Ссылка для приглашений находится на панели настройки. Вы получаете ${f.n(reward)} кредитов, когда игрок, пришедший по ней, набирает ${f.n(energy)} энергии суммарно. Число оплачиваемых приглашений не ограничено.`,
  "tips.borderToll.title": "Выбирайте, где пересекать границу",
  "tips.borderToll.body": (f: Fmt, graceDays: number, decayPerDay: number, openDays: number) =>
    `Галактика, защищающая новых игроков, недоступна первые ${f.n(graceDays)} ${ruDays(f, graceDays)}. После этого пошлина на границе падает на ${f.n(decayPerDay)}% в день и достигает 0 к ${f.n(openDays)}-му дню. Хотя бы одна галактика всегда остаётся без границы.`,
  "tips.instability.title": "Галактики не вечны",
  "tips.instability.body": (f: Fmt, instabilityDays: number, startRate: number) =>
    `Чёрная дыра галактики становится нестабильной, когда ей исполняется ${f.n(instabilityDays)} ${ruDays(f, instabilityDays)}, и начинает поглощать собственный гарнизон: ${f.n(startRate)} ${ru["noun.megaprobe"](f, startRate)} в первый день и вдвое больше в каждый следующий. Когда гарнизон достигнет 0, галактика разрушится, и никто ничего не получит.`,
  "tips.collapse.title": "Разрушение галактики",
  "tips.collapse.body": (f: Fmt, megaprobes: number) =>
    `Для разрушения чёрной дыры нужен гарнизон из ${f.n(megaprobes)} мегазондов, а все солнца галактики должны принадлежать вам или союзникам по клану. Разрушение навсегда добавляет 1 энергию в минуту к каждому вашему солнцу, где бы оно ни находилось. То же получает каждый соклановец, владеющий солнцем в этой галактике.`,

  "quest.heading": "Задания",
  "quest.show": "Показать задания",
  "quest.hide": "Скрыть задания",
  "quest.conquerPlanet.title": "Захватить планету",
  "quest.conquerPlanet.body": "Проведите от своей планеты к отмеченной планете и отпустите. Появится кольцо: перетащите его ручку, чтобы выбрать количество зондов, затем нажмите «Отправить» или Enter. (Быстрый способ: удерживайте 0 во время перетаскивания, чтобы отправить всё.)",
  "quest.conquerPlanet.bodyTouch":
    "Проведите от своей планеты к планете-цели и отпустите палец. Появится кольцо: поверните его, чтобы выбрать количество зондов, затем нажмите «Отправить». Или коснитесь своей планеты, выберите «Отправить» и коснитесь цели.",
  "quest.expand.title": "Расширение",
  "quest.expand.body": (f: Fmt, count: number) =>
    `Захватывайте нейтральные планеты, пока у вас их не станет ${f.n(count)}. Число на планете показывает её гарнизон, и любой рой больше него захватывает её.`,
  "quest.gather.title": "Собрать зонды",
  "quest.gather.body":
    "Проведите от одной своей планеты к другой своей, и зонды пополнят её гарнизон. Каждая ваша планета производит зонды, а быстрее всего оплатить улучшение, собрав их на одной планете.",
  "quest.gather.bodyTouch":
    "Проведите от одной своей планеты к другой и нажмите «Отправить», или коснитесь планеты, выберите «Отправить» и коснитесь другой. Зонды пополнят её гарнизон: так быстрее всего оплатить улучшение.",
  "quest.upgradePlanet.title": "Улучшить планету",
  "quest.upgradePlanet.body": (f: Fmt, cost: number) =>
    `Соберите ${f.n(cost)} зондов на одной планете, нажмите на неё и выберите «Улучшить» в меню. Планета, которой хватает на улучшение, пульсирует. Чем выше уровень, тем быстрее производство.`,
  "quest.conquerSun.title": "Захватить солнце",
  "quest.conquerSun.body": (f: Fmt, cost: number) =>
    `Проведите от одной из своих планет к солнцу. По прибытии каждые ${f.n(cost)} зондов превращаются в 1 суперзонд, а остальное теряется. Число на солнце показывает, сколько суперзондов его защищает, и вам нужно больше.`,
  "quest.skip": "Пропустить обучение",
  "quest.skipTitle": "Пропустить обучение?",
  "quest.skipDetail": (_f: Fmt, amount: string) =>
    `Все задания будут отмечены выполненными, а оставшиеся награды, ${amount}, не будут выплачены. «Клан», «Техника», «Штаб» и «Скины» появятся сразу.`,
  "quest.skipConfirm": "Пропустить обучение",
  "quest.toast.complete": (_f: Fmt, title: string) => `Задание выполнено: ${title}`,
  "quest.toast.unlocked": (_f: Fmt, names: string) => `Открыто: ${names}.`,

  // Названия улучшений техники и что даёт каждый уровень. Множители вычисляются по
  // уровню, поэтому строка принимает уже отформатированное значение.
  "tech.velocity": "Скорость",
  "tech.construction": "Строительство",
  "tech.defense": "Оборона",
  "tech.toughness": "Живучесть",
  "tech.conversion": "Конверсия",
  "tech.assault": "Штурм",
  "tech.salvage": "Трофеи",
  "tech.navigation": "Навигация",
  "tech.terraforming": "Терраформирование",
  "tech.velocity.desc": (_f: Fmt, x: string) => `×${x} скорость роя`,
  "tech.construction.desc": (_f: Fmt, x: string) => `×${x} скорость производства`,
  "tech.defense.desc": (_f: Fmt, x: string) => `×${x} обороны планет`,
  "tech.toughness.desc": (_f: Fmt, pct: string) => `восстанавливает ${pct}% потерь`,
  "tech.conversion.desc": (_f: Fmt, pct: string) => `суперзонды дешевле на ${pct}%`,
  "tech.assault.desc": (_f: Fmt, x: string) => `×${x} атаки`,
  "tech.salvage.desc": (_f: Fmt, pct: string) => `возвращает ${pct}% потерь при атаке`,
  "tech.navigation.desc": (_f: Fmt, pct: string) =>
    `на ${pct}% меньше потерь при перелётах между галактиками`,
  "tech.terraforming.desc": (_f: Fmt, pct: string) => `уровни планет дешевле на ${pct}%`,
  "tech.refining": "Переработка",
  "tech.bombard": "Бомбардировка",
  "tech.ramparts": "Валы",
  "tech.express": "Экспресс",
  "tech.habitat": "Хабитат",
  "tech.siphon": "Сифон",
  "tech.staging": "Плацдарм",
  "tech.breach": "Пролом",
  "tech.bunker": "Бункер",
  "tech.shield": "Щит",
  "tech.accelerator": "Ускоритель",
  "tech.interdictor": "Перехватчик",
  "tech.refining.desc": (_f: Fmt, x: string) => `×${x} энергии от ваших баз`,
  "tech.bombard.desc": (_f: Fmt, x: string) => `×${x} атаки роев с ваших баз`,
  "tech.ramparts.desc": (_f: Fmt, x: string) => `×${x} обороны гарнизонов ваших баз`,
  "tech.express.desc": (_f: Fmt, x: string) => `×${x} скорость роев с ваших баз`,
  "tech.habitat.desc": (_f: Fmt, x: string) => `×${x} производства ваших планет в радиусе базы`,
  "tech.siphon.desc": (_f: Fmt, x: string) => `вражеские планеты в радиусе базы производят с множителем ${x}`,
  "tech.staging.desc": (_f: Fmt, x: string) => `×${x} атаки ваших роев, запущенных в радиусе базы`,
  "tech.breach.desc": (_f: Fmt, x: string) => `вражеские гарнизоны в радиусе базы обороняются с множителем ${x}`,
  "tech.bunker.desc": (_f: Fmt, x: string) => `×${x} обороны ваших планет в радиусе базы`,
  "tech.shield.desc": (_f: Fmt, x: string) => `вражеские рои, прибывающие в радиус базы, атакуют с множителем ${x}`,
  "tech.accelerator.desc": (_f: Fmt, x: string) => `×${x} скорость ваших роев, запущенных в радиусе базы`,
  "tech.interdictor.desc": (_f: Fmt, x: string) => `вражеские рои с целью в радиусе базы летят со скоростью ${x}`,
  "tech.requires": (f: Fmt, name: string, level: number) => `Требуется: ${name}, уровень ${f.n(level)}`,
  "tech.resetAll": "Сбросить все улучшения",

  "common.confirm": "Подтвердить",
  "common.ok": "ОК",
  "common.saving": "Сохранение…",
  "install.label": "Установить",
  "install.title": "Установить приложение",
  "install.cta": "Установить SWARM",

  // ── Приглашение установить (мобильные, всплывает при загрузке) ────────────────
  "installPrompt.title": "Установите SWARM",
  "installPrompt.body":
    "Добавьте SWARM на главный экран. Игра откроется в полноэкранном режиме, без адресной строки браузера.",
  "installPrompt.install": "Установить",

  // ── Панель клана ────────────────────────────────────────────────────────────────
  "panel.clan": "Клан",
  "clan.notInAClan": "Вы не состоите в клане.",
  "clan.energyNote":
    "Энергия, технологии и престиж никогда не делятся и остаются на вашем аккаунте.",
  "clan.verifyToJoin": "Подтвердите почту, чтобы основать клан или вступить в него.",
  "clan.namePlaceholder": "Название клана",
  "clan.usernamePlaceholder": "Имя пользователя",
  "clan.unknownClan": "Неизвестный клан",
  "clan.unknownPlayer": "Неизвестно",
  "clan.roleOwner": "Владелец",
  "clan.roleLeader": "Лидер",
  "clan.promote": "Повысить",
  "clan.demote": "Понизить",
  "clan.promoteToLeader": "Повысить до лидера",
  "clan.demoteToMember": "Понизить до участника",
  "clan.error.emptyName": "Название не может быть пустым",
  "clan.error.playerNotFound": "Игрок не найден",
  "clan.error.playerNotVerified": "Этот игрок не подтвердил почту",

  // ── Аккаунт ─────────────────────────────────────────────────────────────────────
  "panel.account": "Аккаунт",
  "user.guest": "Гость",
  "user.usernamePlaceholder": "имя пользователя",
  "user.editUsername": "Изменить имя пользователя",
  "user.verified": "Подтверждено",
  "user.linkEmail": "Привязать почту",
  "user.changeEmail": "Изменить почту",
  "user.error.usernameLength": (f: Fmt, max: number) => `Имя пользователя должно быть от 1 до ${f.n(max)} символов`,
  "user.error.usernameTaken": "Это имя пользователя уже занято",
  "user.error.usernameFailed": "Не удалось сохранить имя. Попробуйте снова.",

  // ── Подтверждение почты ─────────────────────────────────────────────────────────
  "verify.sending": "Отправка…",
  "verify.sendCode": "Отправить код",
  /** Names the address, so a mistyped one is visible rather than a code that never comes. */
  "verify.codeSentTo": (_f: Fmt, email: string) =>
    `Код отправлен на ${email}. Введите 6-значный код.`,
  "verify.codePlaceholder": "000000",
  "verify.verifying": "Проверка…",
  "verify.verify": "Подтвердить",
  "verify.error.sendFailed": "Не удалось отправить письмо",
  "verify.error.failed": "Не удалось подтвердить",
  "verify.error.badEmail": "Введите корректный адрес почты",
  "verify.error.badCode": "Введите 6-значный код",
  // Коды, которыми отвечают endpoint'ы подтверждения. Игроку показываются только эти
  // два endpoint'а; остальные ошибки API читают только разработчики.
  "api.verify.invalidEmail": "Некорректный адрес почты",
  "api.verify.authRequired": "Требуется токен авторизации",
  "api.verify.sendFailed": "Не удалось отправить письмо с подтверждением",
  "api.verify.invalidCode": "Неверный код",
  "api.verify.noPending": "Подтверждение не запрошено. Запросите новый код.",
  "api.verify.expired": "Код истёк. Запросите новый код.",
  "api.verify.tooManyAttempts": "Слишком много попыток. Запросите новый код.",
  "api.verify.unavailable": "Сервис недоступен. Повторите попытку позже.",
  "api.verify.failed": "Не удалось подтвердить",
  "api.verify.emailTaken": "Эта почта уже привязана к другому аккаунту.",

  // ── Транзакционные письма ───────────────────────────────────────────────────────
  "email.newGalaxy.subject": "SWARM - Появилась новая галактика!",
  "email.newGalaxy.lead": "Только что появилась <strong>новая галактика</strong>.",
  "email.newGalaxy.body": "Успейте застолбить участок, прежде чем всё будет занято.",
  "email.newGalaxy.cta": "Вернуться в игру и застолбить территорию!",
  "email.watch.subject": (_f: Fmt, name: string) => `SWARM - Наблюдение ${name}`,
  "email.watch.cta": "Открыть игру",
  "email.watch.off": "Больше не присылать письма по этому наблюдению",
  "email.unsubscribe": "Отписаться от уведомлений",
  "email.verify.subject": "Ваш код подтверждения SWARM",
  "email.verify.lead": "Введите этот код, чтобы подтвердить почту:",
  "email.verify.expires": (f: Fmt, minutes: number) => {
    const cat = f.pluralCat(minutes);
    return `Код действует ${minutes} ${cat === "one" ? "минуту" : cat === "few" ? "минуты" : "минут"}.`;
  },

  // ── Косметика и магазин ─────────────────────────────────────────────────────────
  "panel.cosmetics": "Настройка",
  "skins.commandCenter": "Командный центр",
  "skins.rent": "Арендовать",
  "skins.renew": "Продлить",
  "skins.colour": "Цвет",
  "skins.colourHue": "Оттенок цвета",
  "skins.applyColour": "Применить цвет",
  "skins.skins": "Скины",
  "skins.particleEffects": "Эффекты частиц",
  "skins.emotes": "Эмоции",
  "skins.emoteFree": "Бесплатно",
  "skins.emoteOwned": "Куплено",
  "skins.emotesNote": (f: Fmt, minutes: number) => `Выберите «Эмоция» в кольце любого своего объекта. Все видят её ${f.n(minutes)} мин.`,
  "skins.equip": "Надеть",
  "skins.equipped": "Надето",
  "skins.copy": "Копировать",
  "skins.copied": "Скопировано",
  "skins.noInvites": "Пока нет приглашений.",
  "skins.generatingLink": "Создаём вашу ссылку...",

  // ── Радиальные меню ─────────────────────────────────────────────────────────────
  // Короткие по необходимости: сидят на небольшой дуге вокруг объекта.
  "radial.close": "Закрыть",
  "radial.cancel": "Отмена",
  "radial.upgrade": "Улучшить",
  "radial.build": "Строить",
  "radial.mark": "Метка",
  "radial.owner": "Владелец",
  "radial.abandon": "Покинуть",
  "radial.auto": "Авто",
  "radial.select": "Выбрать",
  "radial.selected": "Выбрано",
  "radial.collapse": "Разрушить",
  /** Third detail line on the Collapse button once the black hole has turned unstable. */
  "radial.unstableIn": (_f: Fmt, duration: string) => `нестабильно, осталось ${duration}`,
  /** Fourth line: the next debit, and how long until it lands. */
  "radial.unstableBite": (f: Fmt, count: number, duration: string) => {
    const cat = f.pluralCat(count);
    const noun = cat === "one" ? "мегазонд" : cat === "few" ? "мегазонда" : "мегазондов";
    return `поглотит ${f.n(count)} ${noun} через ${duration}`;
  },
  /** Fifth line: what the coming day costs, which is what feeding it has to match. */
  "radial.unstableHold": (f: Fmt, perDay: number) => `${f.n(perDay)} в день, чтобы удержать`,
  "radial.blackHole": "Чёрная дыра",
  "radial.intergalactic": "МЕЖГАЛАКТИЧЕСКИЙ",
  "radial.someIntergalactic": "ЕСТЬ МЕЖГАЛАКТИЧЕСКИЕ ИСТОЧНИКИ",
  "radial.unreachable": "НЕДОСТИЖИМО",
  /** Second line of the dial's border warning: what this particular border costs. */
  "radial.lostInTransit": (f: Fmt, pct: number) => `${f.n(pct)}% теряется в пути`,
  "radial.unreachableDetail": "эта галактика всё ещё под защитой",
  /** Keyed `rim.` rather than `radial.` so LENGTH_LIMITS actually checks it. */
  "rim.give": "Отдать",
  "rim.rename": "Имя",
  "rim.emote": "Эмоция",
  "rim.emoteShield": "Щит",
  "rim.emoteSwords": "Мечи",
  "rim.emoteAngry": "Злость",
  "rim.emoteLaughing": "Смех",
  "rim.emoteQuestion": "Вопрос",
  "rim.emoteExclamation": "Тревога",
  "rim.emoteSkull": "Череп",
  "rim.emoteBrain": "Мозг",
  "rim.emoteBomb": "Бомба",
  // Два слова, которые может нести точная метка на кольце отправки: захват цели или
  // покупка следующего уровня своей планеты. Держим оба короткими: рисуются у кольца.
  "radial.takesIt": "захватит",
  "radial.levelsUp": "улучшит",
  "radial.needAtLeast": (f: Fmt, n: number) => `нужно ≥${f.n(n)}`,
  "radial.nothingArrives": "ничего не прибудет",
  "radial.set": "Задать",
  "radial.upgradeCost": (f: Fmt, held: number, cost: number) => `${f.n(held)} / ${f.n(cost)} зондов`,
  "radial.collapseCost": (f: Fmt, megaprobes: number, threshold: number) =>
    `${f.n(megaprobes)} / ${f.n(threshold)} мегазондов`,
  "radial.countingSuns": "подсчёт солнц этой галактики",
  "radial.collapseNeedsOwner": "разрушить может только владелец",
  "radial.sunControl": (f: Fmt, friendly: number, required: number) =>
    `${f.n(friendly)} / ${f.n(required)} солнц`,

  // ── Экран входа ─────────────────────────────────────────────────────────────────
  "landing.play": "ИГРАТЬ",
  "landing.retry": "ПОВТОРИТЬ",
  // Этапы подключения, показанные под спиннером на стартовом экране.
  "landing.statusConnecting": "Подключение к серверу…",
  "landing.statusAccount": "Проверка аккаунта…",
  "landing.statusGalaxy": "Загрузка галактики…",
  "landing.statusEntering": "Вход в галактику…",

  // ── Карта: режимы и подпись при перетаскивании ─────────────────────────────────

  "drag.auto": "АВТО",
  "drag.firesAt": (f: Fmt, threshold: number, unit: string) =>
    `порог: ${f.n(threshold)} ${unit}`,
  "drag.releaseOnTarget": "отпустите на цели",
  "drag.percentOfUnits": (f: Fmt, pct: number, count: number, unit: string) =>
    `${f.n(pct)}% · ${f.n(count)} ${unit}`,
  "drag.unitsAvailable": (f: Fmt, count: number, unit: string) =>
    `доступно ${f.n(count)} ${unit}`,
  "drag.arrivesAs": (f: Fmt, count: number, unit: string) => `прибудет как ${f.n(count)} ${unit}`,
  "drag.upTo": (f: Fmt, count: number, unit: string) => `максимум ${f.n(count)} ${unit}`,
  /** Held C: the exact payload that takes the target, which is what will be sent. */
  "drag.takesWith": (f: Fmt, count: number, unit: string) => `${f.n(count)} ${unit} · захватит`,
  /** Held C on a friendly planet: the exact payload that buys it its next level. */
  "drag.levelsUpWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · улучшит`,
  /** Held G on a planet of yours under attack: the payload that holds it. */
  "drag.holdsWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · удержит`,
  "drag.intergalactic": (f: Fmt, pct: number) =>
    `МЕЖГАЛАКТИЧЕСКИЙ - ${f.n(pct)}% теряется в пути`,
  "drag.unreachable": "НЕДОСТИЖИМО - всё ещё под защитой",
  "drag.legend":
    "удерживайте 0-9, чтобы отправить такую долю: C возьмёт цель или улучшит, G удержит, ПРОБЕЛ включит автоматизацию",
  /** The same job as `drag.legend` on a touchscreen, where no key can be held. */
  "drag.legendTouch":
    "отпустите, чтобы выбрать количество; кольцо отмечает значение, которое захватывает цель или улучшает её, и содержит Авто",
  /** Multi-source preview: how many sources are in range, and the travel time spread. */
  "drag.sourcesInRange": (f: Fmt, eligible: number, total: number, _noun: string, time: string) =>
    `В зоне: ${f.n(eligible)} из ${f.n(total)}${time ? ` · ${time}` : ""}`,

  // ── Карта: всплывающие уведомления и вспышки ────────────────────────────────────
  "toast.autoRelayAt": (f: Fmt, threshold: number) =>
    `Автопереброска установлена на ${f.n(threshold)} ${ru["noun.superProbe"](f, threshold)}.`,
  "toast.autoAttackAt": (f: Fmt, threshold: number) =>
    `Автоатака установлена на ${f.n(threshold)} ${ru["noun.probe"](f, threshold)}.`,
  "toast.autoAttackCleared": (f: Fmt, count: number, noun: string) =>
    `Автоатака убрана: ${f.n(count)} ${noun}.`,
  "toast.autoAttackSetAt": (f: Fmt, count: number, noun: string, threshold: number, unit: string) =>
    `Автоатака установлена: ${f.n(count)} ${noun}, порог ${f.n(threshold)} ${unit}.`,
  "toast.rateLimited": (f: Fmt, seconds: number) =>
    `Слишком много действий подряд. Действия снова доступны через ${f.n(seconds)} с.`,
  "toast.smallSwarmsHeld": (f: Fmt, count: number, perSecond: number) =>
    `Малых роёв задержано: ${f.n(count)}. Запас малых роёв исчерпан, он пополняется на ${f.n(perSecond)} в секунду.`,
  "toast.autoUpgradeSet": (f: Fmt, count: number, noun: string) =>
    `Автоулучшение установлено: ${f.n(count)} ${noun}.`,
  "toast.autoUpgradeCleared": (f: Fmt, count: number, noun: string) =>
    `Автоулучшение убрано: ${f.n(count)} ${noun}.`,
  "toast.gave": (f: Fmt, count: number, noun: string, name: string) =>
    `Игроку ${name} передано: ${f.n(count)} ${noun}.`,

  // ── Передача объекта соклановцу ─────────────────────────────────────────────────
  "give.pickTitle": "Кому передать",
  "give.noClanmates": "Вы единственный участник своего клана.",
  "give.confirmTitle": "Передать соклановцу",
  "give.confirmDetail": (f: Fmt, count: number, noun: string, name: string) =>
    `Передать игроку ${name}: ${f.n(count)} ${noun}. Зонды и уровни сохранятся. Любая автоматизация на них будет сброшена, и вернуть их сможет только ${name}.`,
  "give.confirm": "Передать",
  "rename.title": "Дать имя",
  "rename.placeholder": "имя",
  "rename.hint": (f: Fmt, max: number) =>
    `До ${f.n(max)} символов. Имена не повторяются. Оставьте поле пустым, чтобы убрать имя.`,
  "rename.error.length": (f: Fmt, max: number) => `Имя может содержать не более ${f.n(max)} символов`,
  "rename.error.taken": "Это имя уже занято",
  "rename.error.verify": "Подтвердите почту, чтобы давать имена",
  "rename.error.failed": "Не удалось сохранить имя. Попробуйте ещё раз.",

  "flash.belowMegaprobeFloor": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% меньше, чем ${f.n(floor)} суперзондов, нужных здесь для одного мегазонда.`,
  "flash.belowSuperProbeFloor": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% меньше, чем ${f.n(floor)} зондов, нужных здесь для одного суперзонда.`,
  "flash.belowBorderSuperProbes": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% меньше, чем ${f.n(floor)} суперзондов, способных пережить границу.`,
  "flash.belowBorderProbes": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% меньше, чем ${f.n(floor)} зондов, способных пережить границу.`,
  "flash.unreachableGalaxy":
    "Эта галактика всё ещё под защитой. Её граница уничтожает всё, что вы отправите.",
  /** Held C against a garrison this source cannot out-number. Also used as the drag
   *  readout's line, so the release refuses with the wording the preview already showed. */
  "flash.cannotTake": (f: Fmt, count: number, unit: string) =>
    `нужно ${f.n(count)} ${unit}, чтобы захватить цель`,
  /** Held C on a friendly planet this source cannot fund a level for. Doubles as the
   *  drag readout line, so the release refuses with the wording the preview showed. */
  "flash.cannotLevelUp": (f: Fmt, count: number, unit: string) =>
    `нужно ${f.n(count)} ${unit} для следующего уровня`,
  /** Held G on a planet of yours this source cannot send enough to hold. */
  "flash.cannotDefend": (f: Fmt, count: number, unit: string) =>
    `нужно ${f.n(count)} ${unit}, чтобы удержать планету`,
  /** Held G where no send is needed, none can land in time, or Auto-upgrade would spend it. */
  "flash.defendNothing": "враждебных роев на подлёте нет",
  "flash.defendHolds": "удержится без помощи",
  "flash.defendTooLate": "падёт раньше, чем долетит этот рой",
  "flash.defendAutomated": "Автоулучшение тратит прибывшее; отключите его для обороны",
  "flash.defendRelay": "ретранслятор этой планеты отправляет прибывшее дальше; отключите его для обороны",
  /** A defend send that only holds if the launch is stamped in time. */
  "flash.defendClose": "впритык: при задержке запуска на секунду-другую рой может прилететь после атаки",
  "flash.sunSwarmsTargets": "Солнечные рои достигают только солнц и чёрных дыр.",
  "flash.planetsCannotReachBlackHole": "Планеты не могут достичь чёрной дыры. Отправляйте с солнца.",

  // ── Карта: панель выделения ─────────────────────────────────────────────────────
  "rim.noAuto": "БезАвто",
  "rim.clear": "Очистить",
  "select.clearSelection": "Снять выделение",
  "select.upgrade": "Улучшить уровень выбранных планет (только тех, кому хватает ресурсов)",
  "select.enableAutoUpgrade": "Включить автоулучшение для выбранных планет",
  "select.disableAutoUpgrade": "Выключить автоулучшение для выбранных планет",
  "select.removeAutoAttacks": "Убрать автоатаки у выбранных",
  "select.give": "Передать выбранные объекты соклановцу",

  // ── Второй проход выгрузки ──────────────────────────────────────────────────────
  // Панель клана.
  "clan.create": "Создать клан",
  "clan.disband": "Распустить клан",
  "clan.leave": "Покинуть клан",
  "clan.kick": "Исключить",
  "clan.invite": "Пригласить",
  "clan.join": "Вступить",
  "clan.decline": "Отклонить",
  "clan.pendingInvites": "Полученные приглашения",
  "clan.invitePlayer": "Пригласить игрока",
  "clan.badgeOwner": "ВЛАДЕЛЕЦ",
  "clan.badgeLeader": "ЛИДЕР",
  "clan.members": "Участники",
  "clan.chat": "Чат клана",

  // Карточка игрока.
  "player.focusOnMap": "Показать на карте",
  "player.clanMember": "Участник клана",
  "player.kickFromClan": "Исключить из клана",
  "player.inviteToClan": "Пригласить в клан",
  "player.cancelInvite": "Отменить приглашение в клан",
  "player.planetsCount": (f: Fmt, n: number) => `Планеты: ${f.n(n)}`,
  "player.galaxiesCollapsed": (f: Fmt, n: number) => `Разрушено галактик: ${f.n(n)}`,
  "player.energyPerSunPerMin": (f: Fmt, rate: number) => `${f.n(rate)} энергии/солнце/мин`,
  "player.invitedYouToJoin": (_f: Fmt, clanName: string | null) =>
    `Приглашение вступить в ${clanName ?? "его клан"}`,

  // Панель аккаунта.
  "user.guestWarning":
    "Гостевые аккаунты временные: через какое-то время доступ к ним можно потерять. Привяжите почту, чтобы сохранить аккаунт.",
  "user.mailOnNewGalaxy": "Получать письмо о появлении новой галактики",
  "user.showTips": "Показывать совет при запуске игры",
  "user.colourVision": "Цветовое зрение",
  "user.relationColours": "Цвета карты по отношениям",
  "rim.incoming": "Атаки",
  "rim.idle": "Простой",
  "map.incomingHelp": (_f: Fmt, eta: string) => `Показать следующее атакуемое тело. Первая атака через ${eta}`,
  "map.idleHelp": "Показать следующую простаивающую планету",
  "user.colourVision.default": "По умолчанию",
  "user.colourVision.protanDeutan": "Протанопия / дейтеранопия (красно-зелёный)",
  "user.colourVision.tritan": "Тританопия (сине-жёлтый)",
  "user.colourVision.highContrast": "Высокий контраст",
  "user.logOut": "Выйти",
  "user.logOutGuestWarning":
    "При выходе этот гостевой аккаунт будет утрачен: без почты его не восстановить, а чтобы снова играть на этом устройстве, понадобится аккаунт.",
  "user.restart": "Перезапуск",
  "user.confirmRestart": "Подтвердите перезапуск",
  "user.restartWarning": "Текущая игра будет сброшена, и вы начнёте заново на новой планете.",
  "user.restarting": "Перезапуск…",
  "user.restartFailed": "Перезапуск не удался. Попробуйте снова.",
  "outOfPlanets.title": "Не осталось планет",
  "outOfPlanets.detail":
    "У вас не осталось ни планет, ни солнц, ни чёрных дыр, ни баз, ни метеоритов. Перезапуск поставит вас на новую домашнюю планету и сохранит имя пользователя, цвет, кредиты, технику и престиж.",

  // Экран входа.
  "landing.tagline": "Бесплатная космическая стратегия MMO в браузере: завоюйте галактику",
  "landing.connectFailed": "Не удалось подключиться. Возможно, сервер недоступен.",
  "landing.generatingWorld": "Создаём ваш мир…",
  "attest.checking": "Проверка браузера…",
  "attest.challenge": "Подтвердите, что вы человек, чтобы продолжить игру.",
  "attest.required": "Нужна короткая проверка браузера. Попробуйте снова.",
  "attest.blocked":
    "Проверка браузера не завершается, поэтому ваши действия отклоняются. Если вы используете блокировщик скриптов, разрешите challenges.cloudflare.com и перезагрузите страницу.",
  "api.attest.unavailable": "Проверка браузера недоступна. Повторите попытку позже.",
  "api.attest.rejected": "Проверка браузера не пройдена.",
  "landing.login": "Вход",
  "landing.skipAsGuest": "Играть как гость",
  "landing.guestFailed": "Не удалось начать гостевую сессию.",
  "landing.spawnTimedOut": "Сервер не ответил. Попробуйте снова.",
  "landing.guestNeedsAccount":
    "Этот браузер блокирует проверку устройства, нужную для гостевой игры. Создайте аккаунт с почтой, чтобы играть.",
  "landing.guestDeviceTaken":
    "На этом устройстве уже есть гостевой аккаунт. Создайте аккаунт с почтой, чтобы играть.",
  "landing.guestNetworkLimit":
    "Из этой сети сегодня создано слишком много гостевых аккаунтов. Создайте аккаунт с почтой, чтобы играть.",
  "landing.worldGenerating": "Мир всё ещё создаётся. Попробуйте ещё раз через мгновение.",
  "landing.navHome": "Главная",
  "landing.navHowToPlay": "Как играть",
  "landing.navStrategy": "Стратегия",
  "landing.navLeaderboard": "Таблица лидеров",

  // Форма подтверждения.
  "verify.enterEmail": "Введите почту, чтобы войти",
  // Заголовок и строка на странице входа. Одна и та же форма регистрирует новый
  // аккаунт, входит в уже существующий с другого устройства и меняет адрес.
  "verify.title": "Вход или регистрация",
  "verify.recoverHint": "Та же почта вернёт вас в аккаунт с любого устройства.",
  "verify.reEnterEmail": "Использовать другую почту",
  "verify.emailPlaceholder": "email@example.com",
  "verify.newEmailPlaceholder": "new-email@example.com",

  // Чат.
  "chat.send": "Отправить",
  "chat.translateToggle": "Переводить сообщения",
  "chat.translatedFrom": (_f: Fmt, language: string) => `Переведено, язык: ${language}`,
  "chat.showOriginal": "Показать оригинал",
  "chat.showTranslation": "Показать перевод",
  "chat.translateNeedsDownload": (_f: Fmt, languages: string) => `Для перевода (язык: ${languages}) браузеру нужно один раз скачать модель.`,
  "chat.translateNeedsDetector": "Для перевода браузеру нужно один раз скачать модель.",
  "chat.translateDownload": "Скачать",
  "chat.translateDownloading": (_f: Fmt, percent: number) => `Загрузка модели перевода: ${percent}%`,

  // Косметика и магазин.
  "skins.verifyToSpend":
    "Подтвердите почту, чтобы тратить кредиты и покупать ещё. Кредиты, полученные за метеориты и задания, сохраняются.",
  "skins.inviteFriends": "Пригласить друзей",
  "skins.referralLine": (f: Fmt, reward: number, energy: number) =>
    `${f.n(reward)} кредитов, когда игрок, пришедший по вашей ссылке, наберёт ${f.n(energy)} энергии суммарно.`,
  "skins.referralCampaignLine": (f: Fmt, reward: number, energy: number, left: string) =>
    `${f.n(reward)} кредитов, вдвое больше обычного, когда игрок, пришедший по вашей ссылке в ближайшие ${left}, наберёт ${f.n(energy)} энергии суммарно.`,
  "skins.buyFor": (f: Fmt, price: number) => `Купить · ${f.n(price)}`,
  "skins.buyNamed": (_f: Fmt, name: string) => `Купить ${name}`,
  "skins.spendDetail": (f: Fmt, price: number, before: number, after: number) =>
    `Потратить ${f.n(price)} кредитов, баланс ${f.n(before)} → ${f.n(after)}.`,
  "skins.creditsBalance": (f: Fmt, credits: number) => `Кредиты: ${f.n(credits)}`,
  "skins.packBonus": (f: Fmt, n: number) => `+${f.n(n)} бонус`,
  "skins.bonusEndsIn": (_f: Fmt, name: string, left: string) => `${name}: осталось ${left}`,
  "skins.bestValue": "Выгоднее всего",
  "sale.body": "Каждый пакет даёт дополнительные кредиты, пока не истечёт таймер.",
  "sale.name.irregular": "Бонусные кредиты",
  "sale.name.christmas": "Рождественский бонус",
  "sale.name.black-friday-2026": "Бонус Чёрной пятницы",
  "skins.inviteStats": (f: Fmt, invited: number, rewarded: number, earned: number) =>
    `Приглашено: ${f.n(invited)} · Награждено: ${f.n(rewarded)} · Заработано: ${f.n(earned)} ${ruCredits(f, earned)}`,
  "skins.applyColourFor": (f: Fmt, price: number) => `Применить цвет · ${f.n(price)} кредитов`,

  // Панель техники.
  "tech.max": "МАКС",
  "tech.energyBlurb":
    "Энергия поступает от ваших солнц и снабжённых баз.",
  "tech.treeLabel": "Древо технологий",
  "tech.zoomIn": "Приблизить",
  "tech.zoomOut": "Отдалить",
  "tech.fit": "Вписать",
  "tech.kind.probe": "Технология зондов",
  "tech.kind.base": "Технология баз",
  "tech.kind.module": "Модуль базы",
  "tech.kind.helper": "Эффект поля, помогает вам",
  "tech.kind.hinderer": "Эффект поля, мешает врагам",
  "tech.kind.step": (f: Fmt, line: string, step: number) => `Модуль базы, ${line}, шаг ${f.n(step)}`,
  "tech.row.level": "Уровень",
  "tech.row.now": "Сейчас",
  "tech.row.next": "Далее",
  "tech.row.atMax": (f: Fmt, max: number) => `На ${f.n(max)}`,
  "tech.row.fieldSlots": "Слотов на базе",
  "tech.row.stack2": "2 пересекающиеся базы",
  "tech.row.stack3": "3 базы",
  "tech.row.stackWith": (f: Fmt, tech: string, level: number) => `3 базы с вашим ${tech} ${f.n(level)}`,
  "tech.row.onBase": "На базе",
  "tech.row.slots": "Слоты",
  "tech.row.opensAt": "Открывается на",
  "tech.row.parentNow": (_f: Fmt, tech: string) => `${tech} сейчас`,
  "tech.capped": (_f: Fmt, value: string) => `${value} (предел)`,
  "tech.notUnlocked": "не открыто",
  "tech.fromLevelOne": (_f: Fmt, effect: string) => `${effect} с 1-го уровня`,
  "tech.unlock": "Открыть",
  "tech.plusLevels": (f: Fmt, n: number) => {
    const cat = f.pluralCat(n);
    return `+${f.n(n)} ${cat === "one" ? "уровень" : cat === "few" ? "уровня" : "уровней"}`;
  },
  "tech.affordableIn": (_f: Fmt, duration: string) => `Хватит через ${duration}.`,
  "tech.queue.title": "Очередь исследований",
  "tech.queue.add": "В очередь",
  "tech.queue.clear": "Очистить",
  "tech.queue.entry": (f: Fmt, name: string, level: number) => `${name} ${f.n(level)}`,
  "tech.queue.nextIn": (_f: Fmt, duration: string) => `Следующее через ${duration}`,
  "tech.queue.nextNow": "Будет куплено в течение минуты",
  "tech.queue.noIncome": "Ждёт дохода",
  "tech.queue.paused": "На паузе, пока Командный центр не арендован снова",
  "tech.queue.needsCc": "Нужен Командный центр",
  "tech.queue.full": (f: Fmt, n: number) => `В очереди не больше ${f.n(n)} уровней`,
  "tech.queue.locked": "Сначала поставьте в очередь то, что её открывает",
  "tech.queue.max": "В очереди до максимального уровня",
  "tech.queue.moveUp": "Выше",
  "tech.queue.moveDown": "Ниже",
  "tech.queue.remove": "Убрать",
  "tech.needsAway": (f: Fmt, tech: string, level: number, energy: number) => `Нужен ${tech} ${f.n(level)}, не хватает ${f.n(energy)} энергии.`,
  "tech.energyAway": (f: Fmt, energy: number) => `Не хватает ${f.n(energy)} энергии.`,
  "tech.opensLater": "Откроется позже",
  "tech.opensAt": (f: Fmt, level: number) => `на ${f.n(level)}`,
  "tech.energyLine": (f: Fmt, energy: number) => `Энергия: ${f.n(energy)}`,
  "tech.collapseBonus": (f: Fmt, count: number, rate: number) => {
    const cat = f.pluralCat(count);
    const word = cat === "one" ? "разрушение" : cat === "few" ? "разрушения" : "разрушений";
    return `${f.n(count)} ${word}, каждое солнце теперь даёт ${f.n(rate)} вместо 1`;
  },
  "tech.level": (f: Fmt, level: number) => `Уровень ${f.n(level)}`,
  "tech.levelOf": (f: Fmt, level: number, max: number) => `${f.n(level)}/${f.n(max)}`,
  "tech.energyProgress": (f: Fmt, have: number, cost: number) => `${f.n(have)} / ${f.n(cost)} энергии`,
  "tech.costEnergy": (f: Fmt, cost: number) => `${f.n(cost)} энергии`,
  "tech.refundsEnergy": (f: Fmt, amount: number) => `Возвращает ${f.n(amount)} энергии`,
  "tech.resetFor": (f: Fmt, cost: number) => `Сбросить все улучшения · ${f.n(cost)} кредитов`,
  "tech.resetConfirmDetail": (f: Fmt, cost: number, refund: number) =>
    `Потратить ${f.n(cost)} кредитов, чтобы сбросить каждое улучшение до уровня 0 и вернуть ${f.n(refund)} энергии.`,
  "tech.refundFor": (f: Fmt, cost: number) => `Вернуть · ${f.n(cost)} кредитов`,
  "tech.refundTitle": (_f: Fmt, name: string) => `Вернуть ${name}`,
  "tech.refundConfirmDetail": (f: Fmt, cost: number, refund: number, name: string) =>
    `Потратить ${f.n(cost)} кредитов, чтобы сбросить ${name} до уровня 0 и вернуть ${f.n(refund)} энергии.`,
  "tech.refundBlocked": (_f: Fmt, name: string) => `Сначала верните ${name}.`,

  // Командный центр, остальное.
  "cc.apply": "Применить",
  "cc.addFilter": "Добавить фильтр",
  "cc.chooseFilterPlaceholder": "Выберите фильтр…",
  "cc.mapSelection": "Выбор на карте",
  "cc.useMapSelection": "Использовать выбор на карте",
  "cc.daysLeft": (f: Fmt, days: number) => {
    const cat = f.pluralCat(days);
    const noun = cat === "one" ? "день" : cat === "few" ? "дня" : "дней";
    return `Осталось ${f.n(days)} ${noun}`;
  },
  "cc.haveCredits": (f: Fmt, credits: number) =>
    `У вас ${f.n(credits)} ${ruCredits(f, credits)}. Больше кредитов можно купить на панели «Настройка».`,
  "cc.rentBlurb": (
    f: Fmt,
    monthCredits: number,
    monthDays: number,
    dayCredits: number,
    dayDays: number,
  ) => {
    const cat = f.pluralCat(dayDays);
    const dayNoun = cat === "one" ? "день" : cat === "few" ? "дня" : "дней";
    return (
      `Командный центр выбирает планеты, солнца, чёрные дыры и базы по условию и применяет ` +
      `одно действие ко всем сразу. ${f.n(monthCredits)} кредитов за ${f.n(monthDays)} дней, ` +
      `или ${f.n(dayCredits)} кредитов за ${f.n(dayDays)} ${dayNoun}. ` +
      `Автоматизация, настроенная с его помощью, продолжает работать и после окончания подписки.`
    );
  },
  "cc.rentFor": (f: Fmt, credits: number, days: number) => {
    const cat = f.pluralCat(days);
    const noun = cat === "one" ? "день" : cat === "few" ? "дня" : "дней";
    return `Аренда · ${f.n(credits)} кредитов · ${f.n(days)} ${noun}`;
  },
  "cc.renewFor": (f: Fmt, credits: number, days: number) => {
    const cat = f.pluralCat(days);
    const noun = cat === "one" ? "день" : cat === "few" ? "дня" : "дней";
    return `Продление · ${f.n(credits)} кредитов · ${f.n(days)} ${noun}`;
  },
  "cc.rentDetail": (f: Fmt, credits: number, days: number) => {
    const cat = f.pluralCat(days);
    const noun = cat === "one" ? "день" : cat === "few" ? "дня" : "дней";
    return `${f.n(credits)} кредитов за ${f.n(days)} ${noun} доступа к Командному центру.`;
  },
  "cc.renewDetail": (f: Fmt, credits: number, days: number, daysLeft: number) => {
    const cat = f.pluralCat(days);
    const noun = cat === "one" ? "день" : cat === "few" ? "дня" : "дней";
    return `${f.n(credits)} кредитов добавят ${f.n(days)} ${noun} к оставшимся ${f.n(daysLeft)}.`;
  },
  /** The footer count. One entry: the noun sits between two numbers, and where the verb
   *  goes is the translation's business. */
  "cc.tally": (f: Fmt, matched: number, total: number, _noun: string, changing: number) =>
    `Подходит: ${f.n(matched)} из ${f.n(total)} · изменится: ${f.n(changing)}`,
  "cc.skippedBelowFloor": (f: Fmt, skipped: number) =>
    `Пропущено: ${f.n(skipped)}. Рой слишком мал, чтобы долететь, или задержан запасом малых роёв`,
  "cc.countedFirst": (f: Fmt, limit: number, noun: string) =>
    `Учтены только первые ${f.n(limit)} ${noun}; реальные значения выше.`,

  // Карта и общие элементы интерфейса.
  "rim.box": "Выбор",
  "rim.cursor": "Курсор",
  "canvas.cursorHelp": "Курсор карты (M): стрелки переходят от объекта к объекту и озвучивают каждый",
  "rim.boxAdd": "Рамка+",
  "canvas.boxSelectHelp":
    "Рамочный выбор: тяните по пустому пространству, чтобы выбрать свои планеты (B), или свои солнца или чёрные дыры, если рамка не охватывает планету. Удерживайте Shift, чтобы добавить к выбору.",
  /** The Box button's second on state. Shift is a key, so on a touchscreen this button is
   *  the only way to add a box to a selection instead of replacing it. */
  "canvas.boxSelectAddHelp":
    "Рамочный выбор, добавление: каждая новая рамка добавляется к выбору, а не заменяет его.",
  "rim.linesAll": "Линии",
  "rim.linesSwarms": "Рои",
  "rim.linesNone": "Скрыты",
  "canvas.linesAllHelp": "Линии: показаны автоматизации и рои. Нажмите, чтобы скрыть линии автоматизаций.",
  "canvas.linesSwarmsHelp": "Линии: показаны только рои в полёте. Нажмите, чтобы скрыть все линии.",
  "canvas.linesNoneHelp": "Линии: скрыты. Рой виден только как точка с числом. Нажмите, чтобы показать все линии.",
  "canvas.tapTargetToSend": "коснитесь цели для отправки",
  "radial.baseUpgradeCost": (f: Fmt, held: number, cost: number) =>
    `${f.n(held)} / ${f.n(cost)} суперзондов`,
  "canvas.raiseBaseTitle": "Возвести базу?",
  "canvas.raiseBaseDetail":
    "На этой клетке появится база 1-го уровня. Это ничего не стоит, не содержит суперзондов и ничего не производит, пока вы её не укомплектуете. Пока она пуста, любой враждебный отряд может её захватить.",
  "canvas.raiseBaseConfirm": "Возвести",
  "canvas.abandonBaseTitle": "Покинуть эту базу?",
  "canvas.abandonBaseDetailEmpty":
    "База будет удалена, а клетка освободится. Новую можно возвести сразу.",
  "canvas.abandonBaseDetailSupplied":
    "База станет нейтральной, её суперзонды будут потеряны. Она никому не платит и исчезнет, когда опустеет.",
  "canvas.abandonBaseConfirm": "Покинуть",
  "flash.raiseNoModifiers": "Возведение базы не требует груза. Отпустите, не удерживая клавишу.",
  "canvas.collapseBlackHole": "Разрушить чёрную дыру",
  "canvas.collapseWarning": (f: Fmt, before: number, after: number) =>
    `Это уничтожит всю галактику: каждую планету и солнце в ней, включая ваши собственные. Вы получаете уровень престижа: каждое ваше солнце навсегда и везде приносит ${f.n(after)} энергии в минуту вместо ${f.n(before)}. Каждый соклановец с солнцем в этой галактике тоже получает уровень.`,
  "common.cancel": "Отмена",
  "common.close": "Закрыть",
  "install.iosHelp": "Нажмите кнопку «Поделиться» на панели браузера, затем «На экран „Домой“».",

  // Состояние соединения, показывается в игре, пока сокет отключён. Не на экране
  // входа, у которого своя строка статуса прямо на основе ConnectPhase.
  "conn.reconnecting":
    "Переподключение. Вы видите состояние до обрыва связи, и ничего из ваших действий сейчас не отправляется.",
  "conn.offline":
    "Нет соединения. Вы видите состояние до его потери, и ничего из ваших действий сейчас не отправляется.",

  // ── Относительное время ─────────────────────────────────────────────────────────
  // Пороги заданы в makeFmt и одинаковы для всех локалей; здесь только формулировки.
  "time.justNow": "только что",
  "time.minutesAgo": (f: Fmt, n: number) => `${f.n(n)} мин назад`,
  "time.hoursAgo": (f: Fmt, n: number) => `${f.n(n)} ч назад`,
  "time.daysAgo": (f: Fmt, n: number) => `${f.n(n)} дн назад`,

  // ── Журнал событий: заголовки ───────────────────────────────────────────────────
  "log.title.attacked": "Атака на планету",
  "log.title.base_raised": "База возведена",
  "log.title.base_lost": "База уснула",
  "log.title.base_expired": "База удалена",
  "log.title.base_module": "Модуль построен",
  "log.built.refinery": "Рафинерия построена",
  "log.built.generator": "Улучшено до Генератора",
  "log.built.reactor": "Улучшено до Реактора",
  "log.built.beacon": "Маяк построен",
  "log.built.array": "Улучшено до Массива",
  "log.built.projector": "Улучшено до Проектора",
  "log.built.shipyard": "Верфь построена",
  "log.built.warpGate": "Улучшено до Врат прыжка",
  "log.built.bastion": "Бастион построен",
  "log.built.citadel": "Улучшено до Цитадели",
  "log.built.anchor": "Улучшено до Якоря",
  "log.built.fortress": "Улучшено до Крепости",
  "log.built.habitat": "Хабитат построен",
  "log.built.siphon": "Сифон построен",
  "log.built.staging": "Плацдарм построен",
  "log.built.breach": "Пролом построен",
  "log.built.bunker": "Бункер построен",
  "log.built.shield": "Щит построен",
  "log.built.accelerator": "Ускоритель построен",
  "log.built.interdictor": "Перехватчик построен",

  // Base modules: the Build panel
  "module.refinery": "Рафинерия",
  "module.generator": "Генератор",
  "module.reactor": "Реактор",
  "module.beacon": "Маяк",
  "module.array": "Массив",
  "module.projector": "Проектор",
  "module.shipyard": "Верфь",
  "module.warpGate": "Врата прыжка",
  "module.bastion": "Бастион",
  "module.citadel": "Цитадель",
  "module.anchor": "Якорь",
  "module.fortress": "Крепость",
  "module.habitat": "Хабитат",
  "module.siphon": "Сифон",
  "module.staging": "Плацдарм",
  "module.breach": "Пролом",
  "module.bunker": "Бункер",
  "module.shield": "Щит",
  "module.accelerator": "Ускоритель",
  "module.interdictor": "Перехватчик",
  "build.line.energy": "Энергия",
  "build.line.radius": "Радиус",
  "build.line.launch": "Запуск",
  "build.line.defence": "Оборона",
  "build.title": (f: Fmt, name: string, level: number) => `${name}, уровень ${f.n(level)}`,
  "build.baseFallback": "База",
  "build.slotsUsed": (f: Fmt, used: number, total: number) => `Занято слотов: ${f.n(used)} из ${f.n(total)}`,
  "build.economy": (f: Fmt, burn: number, pay: number) => `Тратит ${f.n(burn)}, даёт ${f.n(pay)} энергии в минуту`,
  "build.nothing": "Ничего не построено",
  "build.effect.energy": (f: Fmt, n: number) => `${f.n(n)} энергии в минуту`,
  "build.effect.radius": (f: Fmt, r: number) => `Эффекты поля действуют на ${f.n(r)}`,
  "build.effect.shipyard": "Запускает суперзонды к солнцам и чёрным дырам",
  "build.effect.warpGate": "Запуски могут прыгать через любые дружественные Врата прыжка",
  "build.effect.anchor": (f: Fmt, pct: number) => `Врата прыжка; прыжки, заканчивающиеся здесь, теряют только ${f.n(pct)}%`,
  "build.effect.defence": (f: Fmt, mult: number) => `Гарнизон учитывается с множителем x${f.n(mult)} против атакующих`,
  "build.action.build": (f: Fmt, step: string, slots: number) =>
    `Построить: ${step} (${f.n(slots)} ${SLOT(f, slots)})`,
  "build.action.upgrade": (f: Fmt, step: string, delta: number) =>
    `Улучшить: ${step} (+${f.n(delta)} ${SLOT(f, delta)})`,
  "build.complete": "Готово",
  "build.reason.slots": (f: Fmt, missing: number, level: number) =>
    `Не хватает ${f.n(missing)} ${SLOT(f, missing)}, улучшите базу до уровня ${f.n(level)}`,
  "build.reason.full": (f: Fmt, missing: number, max: number) =>
    `Нужно на ${f.n(missing)} ${SLOT(f, missing)} больше, чем у базы уровня ${f.n(max)}`,
  "build.reason.supply": "Сначала снабдите базу",
  "build.reason.unlock": "Откройте в древе технологий",
  "build.reason.radius": "Нужен шаг «Радиус»",
  "build.inactive": (f: Fmt, step: string, tech: string, level: number) => `${step} неактивен до ${tech} ${f.n(level)}`,
  "build.fieldEffects": "Эффекты поля",
  "build.fieldBuilt": "Построено",
  "build.fieldSlots": (f: Fmt, slots: number) => `${f.n(slots)} ${SLOT(f, slots)}`,
  "build.confirmFieldDetail": (f: Fmt, slots: number) => `Занимает ${f.n(slots)} ${SLOT(f, slots)} и не снимается.`,
  "build.confirmTitle": (_f: Fmt, step: string, name: string) => `Построить: ${step} на ${name}?`,
  "build.confirmDetail": (f: Fmt, slots: number) =>
    `В сумме занимает ${f.n(slots)} ${SLOT(f, slots)} и не снимается.`,
  "build.confirm": "Построить",
  "build.legacyNote": (f: Fmt, energy: number, radius: number) =>
    `Эта база работает по старым правилам: ${f.n(energy)} энергии в минуту, радиус ${f.n(radius)}. Первый построенный модуль переведёт её на систему модулей, а все слоты будут пустыми.`,

  // Clan markers
  "marker.title": "Метка клана",
  "marker.attack": "Атака",
  "marker.defend": "Оборона",
  "marker.supply": "Снабжение",
  "marker.clear": "Убрать",
  "log.title.clan_marker": "Метка клана",
  "log.clanMarker.attack": (_f: Fmt, name: string) => `${name}: небесное тело помечено для атаки`,
  "log.clanMarker.defend": (_f: Fmt, name: string) => `${name}: небесное тело помечено для обороны`,
  "log.clanMarker.supply": (_f: Fmt, name: string) => `${name}: небесное тело помечено для снабжения`,
  // Non-aggression pacts between clans (ClanPactsSection, nap.ts).
  "clan.pacts": "Пакты о ненападении",
  "clan.pactsEmpty": "Пактов нет.",
  "clan.pactClanPlaceholder": "Клан для пакта",
  "clan.pactOffer": "Предложить пакт",
  "clan.pactAccept": "Принять",
  "clan.pactDecline": "Отклонить",
  "clan.pactWithdraw": "Отозвать",
  "clan.pactCancel": "Расторгнуть пакт",
  "clan.pactRenew": "Предложить продление",
  "clan.pact.offeredByUs": "Предложен, ждёт ответа",
  "clan.pact.offeredToUs": "Предлагает вашему клану пакт",
  "clan.pact.inForce": "Действует",
  "clan.pact.ending": (f: Fmt, h: number) => `Расторгнут, действует ещё ${f.n(h)} ${ruHours(f, h)}`,
  "clan.pact.renewalByUs": (f: Fmt, h: number) => `Расторгнут, осталось ${f.n(h)} ${ruHours(f, h)}. Продление предложено`,
  "clan.pact.renewalToUs": (f: Fmt, h: number) => `Расторгнут, осталось ${f.n(h)} ${ruHours(f, h)}. Они предлагают продление`,
  "clan.error.clanNotFound": "Клана с таким названием нет.",
  "clan.error.ownClan": "Это ваш собственный клан.",
  "fail.pactOffer": "Предложение пакта отклонено.",
  "fail.pactAccept": "Не удалось принять пакт.",
  "fail.pactCancel": "Не удалось расторгнуть пакт.",
  "fail.pactAttackInFlight": "Нельзя, пока рой одного клана летит к другому.",
  "fail.clanJoinPactFlight": "Нельзя вступить, пока рой летит между вами и партнёром клана по пакту.",
  "confirm.pactCancelTitle": (_f: Fmt, name: string) => `Расторгнуть пакт с ${name}`,
  "confirm.pactCancelDetail": (f: Fmt, h: number) => `Оба клана остаются связаны ещё ${f.n(h)} ${ruHours(f, h)}. После этого стороны могут атаковать друг друга.`,
  "nap.sendRefused": "Пакт о ненападении запрещает отправлять зонды этому игроку.",
  "log.title.clan_nap": "Пакт о ненападении",
  "log.napOffered": (_f: Fmt, who: string, from: string, to: string) => `${who} (${from}) предложил пакт клану ${to}`,
  "log.napAccepted": (_f: Fmt, who: string, clan: string, other: string) => `${who} (${clan}) принял пакт с ${other}`,
  "log.napCancelled": (f: Fmt, who: string, clan: string, other: string, hours: string) => `${who} (${clan}) расторг пакт с ${other}. Он действует ещё ${f.n(+hours)} ${ruHours(f, +hours)}`,
  "log.napOfferDropped": (_f: Fmt, who: string, clan: string, other: string) => `${who} (${clan}) снял предложение пакта с ${other}`,
  "log.napOfferDisbanded": (_f: Fmt, clan: string) => `Предложение пакта с ${clan} отменено: клан распущен`,
  "log.napClanDisbanded": (f: Fmt, clan: string, hours: string) => `Клан ${clan} распущен. Пакт с ним действует ещё ${f.n(+hours)} ${ruHours(f, +hours)}`,
  "log.napEnded": (_f: Fmt, a: string, b: string) => `Пакт между ${a} и ${b} закончился`,
  "log.napSwarmLost": (f: Fmt, owner: string, n: string) => `Рой из ${f.n(+n)} потерян у тела игрока ${owner}: у ваших кланов пакт`,
  "log.napSwarmTurnedAway": (f: Fmt, sender: string, n: string) => `Рой из ${f.n(+n)} от ${sender} потерян: у ваших кланов пакт`,
  "clan.markers": "Метки",
  "clan.markersEmpty": "Меток нет.",
  "clan.markerRow": (f: Fmt, kind: string, body: string, name: string, minutes: number) =>
    `${kind}: ${body}, метка от ${name}, осталось ${f.n(minutes)} мин`,

  // Warp Gate jumps in the send dial
  "jump.label": "Прыжок через",
  "jump.none": "Нет, лететь напрямую",
  "jump.gate": (_f: Fmt, gate: string, owner: string) => `${gate} (${owner})`,
  "jump.loss": (f: Fmt, pct: number) => `При прыжке теряется ${f.n(pct)}%`,
  "jump.lossToll": (f: Fmt, pct: number, toll: number) => `При прыжке теряется ${f.n(pct)}%, затем ${f.n(toll)}% на границе`,
  "logs.group.bases": "Базы",
  "log.baseRaised": "База возведена",
  "log.baseLost": "База лишилась суперзондов и уснула",
  "log.baseExpired": "База слишком долго стояла пустой и была удалена",
  "log.capturedBase": "Захвачена нейтральная база",
  "log.gaveBase": (f: Fmt, count: string, name: string) =>
    `Игроку ${name} передано: ${f.n(Number(count))} ${ru["noun.base"](f, Number(count))}`,
  "log.receivedBase": (f: Fmt, count: string, name: string) =>
    `От ${name} получено: ${f.n(Number(count))} ${ru["noun.base"](f, Number(count))}`,
  "log.title.conquered": "Планета захвачена",
  "log.title.lost": "Планета потеряна",
  "log.title.supported": "Планета поддержана",
  "log.title.incoming": "Входящая атака",
  "log.title.sun_attacked": "Атака на солнце",
  "log.title.sun_conquered": "Солнце захвачено",
  "log.title.sun_lost": "Солнце потеряно",
  "log.title.sun_supported": "Солнце поддержано",
  "log.title.sun_incoming": "Входящая атака на солнце",
  "log.title.bh_attacked": "Атака на чёрную дыру",
  "log.title.bh_conquered": "Чёрная дыра захвачена",
  "log.title.bh_lost": "Чёрная дыра потеряна",
  "log.title.bh_supported": "Чёрная дыра поддержана",
  "log.title.bh_incoming": "Входящая атака на чёрную дыру",
  "log.title.bh_unstable": "Чёрная дыра нестабильна",
  "log.title.bh_collapsed": "Галактика разрушена",
  "log.title.clan_invite": "Приглашение в клан",
  "log.title.clan_joined": "Вступление в клан",
  "log.title.clan_kicked": "Исключение из клана",
  "log.title.gave": "Передано",
  "log.title.received": "Получено",
  "log.title.meteorite": "Метеорит собран",
  "log.title.referral": "Награда за приглашение",
  "log.title.command": "Командный центр",
  "log.title.watch": "Наблюдение",
  "log.title.tech_refund": "Технологии возмещены",
  "log.techRefund": (f: Fmt, amount: string) => `Древо технологий сброшено: возвращено ${f.n(Number(amount))} энергии`,
  "log.researchQueue": (f: Fmt, tech: string, level: string) => `Очередь исследований купила ${ru[techNameKey(tech)] ?? tech} ${f.n(+level)}`,
  /** For a log_type this bundle does not know, which a newer server module can send. */
  "log.title.default": "Событие",

  // ── Журнал событий: тексты ──────────────────────────────────────────────────────
  // Счётчики приходят как строки, потому что в канале передачи это текст. Здесь же
  // приведение к числу избавляет от него все места вызова.
  //
  // Фразы с именем игрока построены безлично («X: отправлено N»), а не через глагол
  // прошедшего времени, потому что род имени игрока неизвестен, а «отправил/отправила»
  // требует согласования.
  "log.incoming": (f: Fmt, name: string, probes: string) => {
    const cat = f.pluralCat(+probes);
    const noun = cat === "one" ? "зонд" : cat === "few" ? "зонда" : "зондов";
    return `${name}: отправлено ${f.n(+probes)} ${noun}`;
  },
  "log.sunIncoming": (f: Fmt, name: string, probes: string) => {
    const cat = f.pluralCat(+probes);
    const noun = cat === "one" ? "зонд" : cat === "few" ? "зонда" : "зондов";
    return `${name}: отправлено ${f.n(+probes)} ${noun} к вашему солнцу`;
  },
  "log.bhIncoming": (f: Fmt, name: string, probes: string) => {
    const cat = f.pluralCat(+probes);
    const noun = cat === "one" ? "суперзонд" : cat === "few" ? "суперзонда" : "суперзондов";
    return `${name}: отправлено ${f.n(+probes)} ${noun} к чёрной дыре`;
  },

  "log.sentProbes": (f: Fmt, name: string, n: string) => {
    const cat = f.pluralCat(+n);
    const noun = cat === "one" ? "зонд" : cat === "few" ? "зонда" : "зондов";
    return `${name}: отправлено ${f.n(+n)} ${noun}`;
  },
  "log.sentSuperProbes": (f: Fmt, name: string, n: string) => {
    const cat = f.pluralCat(+n);
    const noun = cat === "one" ? "суперзонд" : cat === "few" ? "суперзонда" : "суперзондов";
    return `${name}: отправлено ${f.n(+n)} ${noun}`;
  },
  "log.sentMegaprobes": (f: Fmt, name: string, n: string) => {
    const cat = f.pluralCat(+n);
    const noun = cat === "one" ? "мегазонд" : cat === "few" ? "мегазонда" : "мегазондов";
    return `${name}: отправлено ${f.n(+n)} ${noun}`;
  },

  "log.repeat": (f: Fmt, sentence: string, n: string) => {
    const word = f.pluralCat(+n) === "few" ? "раза" : "раз";
    return `${sentence} (${f.n(+n)} ${word})`;
  },

  "log.takenFrom": (_f: Fmt, name: string) => `Отнято у ${name}`,
  "log.lostTo": (_f: Fmt, name: string) => `Отошло к ${name}`,
  "log.capturedNeutralPlanet": "Захвачена нейтральная планета",
  "log.capturedNeutralSun": "Захвачено нейтральное солнце с суперзондами",
  "log.capturedNeutralBlackHole": "Захвачена нейтральная чёрная дыра",
  "log.blackHoleUnstable": (f: Fmt, hours: string) => {
    const cat = f.pluralCat(+hours);
    const noun = cat === "one" ? "час" : cat === "few" ? "часа" : "часов";
    return `Гарнизон истощается. При текущей скорости осталось ${f.n(+hours)} ${noun}`;
  },
  "log.blackHoleCollapsed": "Гарнизон закончился. Галактика разрушена, и никто ничего не получил",
  "log.collapsePrestige": (f: Fmt, rate: string) =>
    `+1 престиж. Теперь каждое ваше солнце приносит ${f.n(+rate)} энергии в минуту`,
  "log.sunConqueredFrom": (_f: Fmt, name: string) => `Захвачено у ${name} суперзондами`,
  "log.sunLostTo": (_f: Fmt, name: string) => `Потеряно в атаке суперзондов от ${name}`,

  "log.meteorite": (f: Fmt, credits: string) => {
    const cat = f.pluralCat(+credits);
    const noun = cat === "one" ? "кредит" : cat === "few" ? "кредита" : "кредитов";
    return `+${f.n(+credits)} ${noun}`;
  },
  "log.referral": (f: Fmt, name: string, energy: string, credits: string) => {
    const cat = f.pluralCat(+credits);
    const noun = cat === "one" ? "кредит" : cat === "few" ? "кредита" : "кредитов";
    return `${name}: ${f.n(+energy)} энергии. +${f.n(+credits)} ${noun}`;
  },

  // Clan rows carried a "{a}|{b}" payload before there was a general mechanism, and the
  // panel rejoined it with a dash. Same output, without the ad-hoc delimiter.
  "log.clanInvite": (_f: Fmt, clan: string, sender: string) => `${clan} - ${sender}`,
  "log.clanJoined": (_f: Fmt, joiner: string, clan: string) => `${joiner} - ${clan}`,
  "log.clanKicked": (_f: Fmt, clan: string, leader: string) => `${clan} - ${leader}`,

  // One pair of log types covers all three bodies, so the body a row is about lives in
  // the key rather than in an argument: naming it inline is the only way each language
  // gets to put the noun where its grammar wants it.
  "log.gavePlanet": (f: Fmt, count: string, name: string) => {
    const cat = f.pluralCat(+count);
    const noun = cat === "one" ? "планета" : cat === "few" ? "планеты" : "планет";
    return `Игроку ${name} передано: ${f.n(+count)} ${noun}`;
  },
  "log.receivedPlanet": (f: Fmt, count: string, name: string) => {
    const cat = f.pluralCat(+count);
    const noun = cat === "one" ? "планета" : cat === "few" ? "планеты" : "планет";
    return `От ${name} получено: ${f.n(+count)} ${noun}`;
  },
  "log.gaveSun": (f: Fmt, count: string, name: string) => {
    const cat = f.pluralCat(+count);
    const noun = cat === "one" ? "солнце" : cat === "few" ? "солнца" : "солнц";
    return `Игроку ${name} передано: ${f.n(+count)} ${noun}`;
  },
  "log.receivedSun": (f: Fmt, count: string, name: string) => {
    const cat = f.pluralCat(+count);
    const noun = cat === "one" ? "солнце" : cat === "few" ? "солнца" : "солнц";
    return `От ${name} получено: ${f.n(+count)} ${noun}`;
  },
  "log.gaveBlackHole": (f: Fmt, count: string, name: string) => {
    const cat = f.pluralCat(+count);
    const noun = cat === "one" ? "чёрная дыра" : cat === "few" ? "чёрные дыры" : "чёрных дыр";
    return `Игроку ${name} передано: ${f.n(+count)} ${noun}`;
  },
  "log.receivedBlackHole": (f: Fmt, count: string, name: string) => {
    const cat = f.pluralCat(+count);
    const noun = cat === "one" ? "чёрная дыра" : cat === "few" ? "чёрные дыры" : "чёрных дыр";
    return `От ${name} получено: ${f.n(+count)} ${noun}`;
  },

  // The Command Center summary. Pluralised here rather than in Rust, which had its own
  // English match arms for the noun.
  "log.watch": (f: Fmt, name: string, subject: string, count: string) =>
    `${name}: подходит не меньше ${f.n(+count)} ${subjectNoun(f, subject, +count)}`,
  "log.command": (f: Fmt, subject: string, changed: string, matched: string) =>
    `Изменено: ${f.n(+changed)} ${subjectNoun(f, subject, +changed)} из ${f.n(+matched)} подходящих`,
  "log.commandSkipped": (
    f: Fmt,
    subject: string,
    changed: string,
    matched: string,
    skipped: string,
  ) => `${ru["log.command"](f, subject, changed, matched)}, пропущено ${f.n(+skipped)}: рой слишком мал или задержан`,
  "log.commandOutOfCpu": (
    f: Fmt,
    subject: string,
    changed: string,
    matched: string,
    skipped?: string,
  ) =>
    `${ru["log.command"](f, subject, changed, matched)}, остановлено: закончился CPU${skipped && +skipped > 0 ? `, пропущено ${f.n(+skipped)}: рой слишком мал или задержан` : ""}`,

  // ── Отклонённые действия и подтверждения ──────────────────────────────────────────
  "common.cannotUndo": "Я понимаю, что это необратимо.",
  "fail.clanCreate": "Не удалось создать клан. Возможно, имя уже занято.",
  "fail.clanLeave": "Не удалось покинуть клан.",
  "fail.clanDisband": "Не удалось распустить клан.",
  "fail.clanJoin": (f: Fmt, max: number) =>
    `Не удалось вступить в клан. Возможно, он уже заполнен: в клане не больше ${f.n(max)} участников.`,
  "fail.skipTutorial": "Не удалось пропустить обучение.",
  "fail.clanDecline": "Не удалось отклонить приглашение.",
  "fail.clanInvite": "Приглашение отклонено. Клан может быть заполнен, либо игрок уже приглашён или состоит в клане.",
  "fail.clanWithdraw": "Не удалось отозвать приглашение.",
  "fail.clanRole": "Не удалось изменить роль.",
  "fail.clanKick": "Не удалось исключить игрока из клана.",
  "fail.chatSend": "Сообщение не отправлено.",
  "fail.chatTooFast": "Слишком часто. Подождите несколько секунд.",
  "fail.chatDuplicate": "Вы только что отправили это сообщение.",
  "fail.cosmetic": "Не удалось применить изменение.",
  "fail.emote": "Эмоция отклонена.",
  "fail.star": "Не удалось изменить отметку.",
  "fail.purchase": "Покупка отклонена. Кредиты не списаны.",
  "fail.checkout": "Не удалось открыть оплату. Попробуйте ещё раз.",
  "fail.techUpgrade": "Улучшение отклонено. Энергия не потрачена.",
  "fail.researchQueue": "Очередь исследований не изменена.",
  "fail.techReset": "Сброс отклонён. Кредиты не списаны.",
  "fail.techRefund": "Возврат отклонён. Кредиты не списаны.",
  "fail.setting": "Не удалось сохранить настройку.",
  "fail.upgrade": "Улучшение отклонено.",
  "fail.abandon": "Не удалось покинуть базу.",
  "fail.build": "Строительство отклонено.",
  "fail.jump": "Прыжок отклонён.",
  "fail.send": "Отправка отклонена.",
  "fail.marker": "Метка отклонена.",
  "fail.collapse": "Разрушение отклонено. Ничего не уничтожено.",
  "fail.give": "Передача отклонена. Владелец не изменился.",
  "fail.rent": "Покупка Командного центра отклонена. Кредиты не списаны.",
  "fail.boost": "Покупка ускорения отклонена. Кредиты не списаны.",
  "fail.presetDelete": (_f: Fmt, name: string) => `Не удалось удалить «${name}».`,
  "confirm.disbandTitle": "Распустить клан",
  "confirm.disbandDetail": (_f: Fmt, name: string) => `Клан ${name} удаляется вместе с приглашениями, все участники выходят из него. Солнца, которые вы держали вместе, пересчитываются и могут сменить владельца.`,
  "confirm.leaveTitle": "Покинуть клан",
  "confirm.leaveDetail": (_f: Fmt, name: string) => `Вы покидаете клан ${name}. Чтобы вернуться, нужно новое приглашение. Солнца, которые вы держите вместе с его участниками, пересчитываются и могут сменить владельца.`,
  "confirm.kickTitle": (_f: Fmt, name: string) => `Исключить ${name} из клана`,
  "confirm.kickDetail": "Чтобы вернуться, понадобится новое приглашение. Общие солнца пересчитываются и могут сменить владельца.",
  "confirm.presetDeleteDetail": "Шаблон и его расписание будут удалены.",
  "common.delete": "Удалить",

  // ── Причины неактивных кнопок ─────────────────────────────────────────────────────
  "skins.notEnoughCredits": (f: Fmt, price: number, have: number) => `Нужно ${f.n(price)} ${ruCredits(f, price)}. У вас ${f.n(have)}.`,

  // ── Проблемы с push-уведомлениями ─────────────────────────────────────────────────
  "logs.pushDenied": "Уведомления для этого сайта заблокированы в настройках браузера.",
  "logs.pushFailed": "Не удалось включить уведомления. Попробуйте ещё раз.",

  // ── Результат командного центра ───────────────────────────────────────────────────
  "cc.ran": (_f: Fmt, action: string) => `«${action}» выполнено. Результат записан в журнале.`,
  "cc.runFailed": (_f: Fmt, action: string) => `«${action}» отклонено. Ничего не изменилось, CPU не потрачен.`,

  // ── Новые ключи ────────────────────────────────────────────────────────────────────
  "select.count": (f: Fmt, n: number, noun: string) => `Выбрано: ${f.n(n)} ${noun}`,
  "clan.sentInvites": "Отправленные приглашения",
  "clan.full": (f: Fmt, max: number) => `Клан заполнен (${f.n(max)} ${ru["noun.member"](f, max)}).`,
  "installPrompt.dontShow": "Больше не показывать",
  "shortcuts.title": "Клавиатура и мышь",
  "shortcuts.pan": "WASD, или стрелки вне режима курсора карты: переместить камеру",
  "shortcuts.zoom": "Плюс и минус, либо колесо мыши: масштабирование",
  "shortcuts.box": "B: включить/выключить рамочный выбор. Shift во время рисования добавляет к выбору",
  "shortcuts.ctrlDrag": "Ctrl или Cmd и перетаскивание: рамка без включения режима, всегда добавляет",
  "shortcuts.digits": "0–9 во время перетаскивания запуска: отправить 10–90%, 0 отправляет всё",
  "shortcuts.exact": "C во время перетаскивания запуска: отправить ровно столько, чтобы захватить цель или повысить её уровень",
  "shortcuts.defend": "G во время перетаскивания запуска на свою планету: отправить ровно столько, чтобы удержать её против всех летящих к ней вражеских роёв",
  "shortcuts.space": "Пробел во время перетаскивания запуска: задать автоматизацию вместо разового запуска",
  "shortcuts.escape": "Escape: закрыть верхний диалог, панель или меню, затем снять выделение",
  "shortcuts.clearClick": "Двойной клик по пустому месту: снять выделение",
  "shortcuts.enemy": "Клик по вражескому объекту: открыть карточку его владельца",
  "shortcuts.help": "?: показать этот список",
  "shortcuts.record": "V: открыть панель записи. Любое смещение или масштабирование забирает камеру у режиссёра",
  "shortcuts.mapFocus": "M, Tab или кнопка «Курсор»: включить или выключить режим курсора карты. Стрелки затем переходят от объекта к объекту и озвучивают каждый",
  "shortcuts.mapShift": "Shift и стрелка на карте: переход только к объектам с тем же владельцем, что и текущий",
  "shortcuts.mapPages": "Page Up и Page Down на карте: переход по вашим объектам. Home переносит к самому сильному",
  "shortcuts.mapInfo": "R на карте: что находится вокруг, по направлениям. L: где это в галактике. I: входящие атаки",
  "shortcuts.mapSend": "Пробел в режиме курсора карты: добавить объект в выделение или убрать из него. Enter: то же, что касание объекта; отправляет выделение, если оно есть",
  "a11y.mapRole": "карта галактики",
  "a11y.mapCursorLabel": "Карта галактики. Нажмите M для курсора карты: стрелки переходят от объекта к объекту, R озвучивает окружение, L сообщает, где вы находитесь, I называет входящие атаки. Пробел выбирает, Enter выполняет действие. Знак вопроса выводит список всех клавиш.",
  "cursor.on": "Курсор карты включён.",
  "cursor.off": "Курсор карты выключен.",
  "cursor.empty": "Здесь пока ничего не загружено. Попробуйте стрелку или Home.",
  "cursor.dir.n": "север",
  "cursor.dir.ne": "северо-восток",
  "cursor.dir.e": "восток",
  "cursor.dir.se": "юго-восток",
  "cursor.dir.s": "юг",
  "cursor.dir.sw": "юго-запад",
  "cursor.dir.w": "запад",
  "cursor.dir.nw": "северо-запад",
  "cursor.rel.self": "ваш",
  "cursor.rel.ally": "союзник",
  "cursor.rel.enemy": "враг",
  "cursor.rel.neutral": "нейтральный",
  "cursor.bodyHead": (_f: Fmt, relation: string, kind: string) => `${kind} (${relation})`,
  "cursor.level": (f: Fmt, level: number) => `уровень ${f.n(level)}`,
  "cursor.owner": (_f: Fmt, name: string) => `владелец ${name}`,
  "cursor.step": (f: Fmt, dir: string, cells: number, body: string) => {
    const cat = f.pluralCat(cells);
    const word = cat === "one" ? "клетка" : cat === "few" ? "клетки" : "клеток";
    return `${dir}, ${f.n(cells)} ${word}: ${body}`;
  },
  "cursor.nothing": (_f: Fmt, dir: string) => `Ничего не загружено, направление ${dir}. Вид смещается, направление ${dir}.`,
  "cursor.noOwn": "У вас нет ничего на карте.",
  "cursor.radarHead": (f: Fmt, radius: number) => {
    const cat = f.pluralCat(radius);
    const word = cat === "one" ? "клетка" : cat === "few" ? "клетки" : "клеток";
    return `В радиусе ${f.n(radius)} ${word}`;
  },
  "cursor.radarEmpty": (f: Fmt, radius: number) => {
    const cat = f.pluralCat(radius);
    const word = cat === "one" ? "клетка" : cat === "few" ? "клетки" : "клеток";
    return `В радиусе ${f.n(radius)} ${word} ничего не загружено.`;
  },
  "cursor.radarSector": (f: Fmt, dir: string, counts: string, nearest: number) => {
    const cat = f.pluralCat(nearest);
    const word = cat === "one" ? "клетка" : cat === "few" ? "клетки" : "клеток";
    return `${dir}: ${counts}, ближайший через ${f.n(nearest)} ${word}`;
  },
  "cursor.radar.self": (f: Fmt, n: number) => `${f.n(n)} своих`,
  "cursor.radar.ally": (f: Fmt, n: number) => `${f.n(n)} союзных`,
  "cursor.radar.enemy": (f: Fmt, n: number) => `${f.n(n)} вражеских`,
  "cursor.radar.neutral": (f: Fmt, n: number) => `${f.n(n)} нейтральных`,
  "cursor.whereGalaxy": (f: Fmt, cells: number, dir: string, galaxy: bigint, toEdge: number) => {
    const cat1 = f.pluralCat(cells);
    const w1 = cat1 === "one" ? "клетка" : cat1 === "few" ? "клетки" : "клеток";
    const cat2 = f.pluralCat(toEdge);
    const w2 = cat2 === "one" ? "клетка" : cat2 === "few" ? "клетки" : "клеток";
    return `Галактика ${f.n(galaxy)}, ${f.n(cells)} ${w1} от центра, направление ${dir}, до края ${f.n(toEdge)} ${w2}`;
  },
  "cursor.whereCentre": (f: Fmt, galaxy: bigint, toEdge: number) => {
    const cat = f.pluralCat(toEdge);
    const word = cat === "one" ? "клетка" : cat === "few" ? "клетки" : "клеток";
    return `Центр галактики ${f.n(galaxy)}, до края ${f.n(toEdge)} ${word}`;
  },
  "cursor.whereDeep": (f: Fmt, galaxy: bigint, toEdge: number, dir: string) => {
    const cat = f.pluralCat(toEdge);
    const word = cat === "one" ? "клетка" : cat === "few" ? "клетки" : "клеток";
    return `Открытый космос. Край галактики ${f.n(galaxy)} в ${f.n(toEdge)} ${word}, направление ${dir}`;
  },
  "cursor.whereNowhere": "Открытый космос, галактика не загружена",
  "cursor.nearestOwn": (f: Fmt, cells: number, dir: string) => {
    const cat = f.pluralCat(cells);
    const word = cat === "one" ? "клетка" : cat === "few" ? "клетки" : "клеток";
    return `Ваш ближайший объект в ${f.n(cells)} ${word}, направление ${dir}`;
  },
  "cursor.incoming": (f: Fmt, n: number) => {
    const cat = f.pluralCat(n);
    const adj = cat === "one" ? "вражеский" : "вражеских";
    const word = cat === "one" ? "рой" : cat === "few" ? "роя" : "роёв";
    return `${f.n(n)} ${adj} ${word} на подходе`;
  },
  "cursor.incomingOne": (f: Fmt, probes: number, dir: string, seconds: number, target: string) =>
    `${f.n(probes)}, направление ${dir}, прибытие через ${f.duration(seconds * 1000)}${target ? `, цель ${target}` : ""}`,
  "cursor.incomingNone": "Вражеских роёв на подходе нет.",
  "cursor.cannotSend": "Выделение не может отправить сюда.",
  "cursor.outOfRange": "Вне досягаемости выделения.",
  "cursor.sendTime": (_f: Fmt, time: string) => `Отправка занимает ${time}`,
  "cursor.changedHands": (_f: Fmt, body: string) => `Сменился владелец: ${body}`,
  "cursor.selection": (f: Fmt, n: number) => `Выбрано: ${f.n(n)}`,
  "cursor.cannotSelect": "Этот объект нельзя выбрать.",
  "cursor.noMenu": "У этого объекта нет меню.",

  // ── Подсказки интерфейса ──────────────────────────────────────────────────────────
  "skins.previewing": "Это только предпросмотр. Ничего не куплено и не надето, пока вы не нажмёте кнопку.",
  "common.previousPage": "Предыдущая страница",
  "common.nextPage": "Следующая страница",

  // ── Названия косметики ────────────────────────────────────────────────────────────
  "skins.none": "Нет",

  // ── Кольцо атаки ──────────────────────────────────────────────────────────────────
  "radial.send": "Отправить",
  "radial.clearAutoTitle": "Убрать автоматизацию",
  "radial.clearAutoDetail": "Источники перестанут сами отправлять на эту цель. Задать её снова можно через кольцо.",

  // ── Жесты касания ─────────────────────────────────────────────────────────────────
  "drop.cometFromSun": "Рой солнца не достигает метеорита. Отправляйте с планеты.",
  "drop.blackHoleFromPlanet": "Планеты не достигают чёрной дыры. Отправляйте с солнца.",
  "drop.baseFromSun": "Рой солнца не достигает базы. Отправляйте с планеты.",
  "drop.planetFromSun": "Рой солнца достигает только солнц и чёрных дыр.",
  "drop.planetFromBase": "База достигает только солнц, чёрных дыр и дружественных баз.",
  "drop.needsShipyard": "Постройте верфь, чтобы запускать рои к солнцам и чёрным дырам.",
  "toast.zoomInToLaunch": "Приблизьте, чтобы запускать. При таком отдалении перетаскивание двигает карту.",
  "toast.tapTargetToSend": "Коснитесь планеты, куда отправить зонды. Коснитесь этой планеты ещё раз, чтобы отменить.",
  "radial.reinforce": "Усилить",
  "canvas.tapToEditSelection": "перетащите для отправки, коснитесь своих, чтобы добавить или убрать",

  // ── Причины для касания ───────────────────────────────────────────────────────────
  "select.allMaxed": "Все выбранные планеты на максимальном уровне, автоматизировать нечего.",
  "select.noAutoToClear": "Ни у одного выбранного объекта нет автоматизации.",
  "logs.showOnMap": "Показать на карте",

  // ── Причины на кольце ─────────────────────────────────────────────────────────────
  "radial.autoUnreachable": "Автоматизация к этой цели пока недоступна: её галактика ещё под защитой.",

  // ── Доступность и игра на клавиатуре ───────────────────────────────────────────────
  "a11y.withUnread": (_f: Fmt, name: string) => `${name}, непрочитано`,
  "a11y.guestAccount": (_f: Fmt, name: string) => `${name}, гостевой аккаунт`,
  "a11y.mainNav": "Главное",
  "a11y.mapLabel": "Карта галактики. Используйте панель Фокус (F), чтобы управлять вашими планетами и солнцами с клавиатуры.",
  "a11y.skipToFocus": "Перейти к панели Фокус",
  "a11y.rank": "Ранг",
  "a11y.you": "(вы)",
  "a11y.done": "готово",
  "a11y.bodyMenu": (_f: Fmt, kind: string) => `меню ${kind}`,
  "a11y.sortedAsc": "отсортировано по возрастанию",
  "a11y.sortedDesc": "отсортировано по убыванию",
  "a11y.dialSendLabel": "Зонды для отправки",
  "a11y.dialThresholdLabel": "Порог автоматизации",
  "a11y.dialThreshold": (f: Fmt, value: number, unit: string) => `${f.n(value)} ${unit}`,
  "a11y.dialExact": (f: Fmt, label: string, probes: number) => `${label}: ${f.n(probes)} ${ru["noun.probe"](f, probes)}`,
  "a11y.dialNothing": (f: Fmt, percent: number) => `${f.n(percent)}%, ничего не прибудет`,
  "a11y.dialPercent": (f: Fmt, percent: number, sent: number, arriving: number, time: string) =>
    `${f.n(percent)}%, отправляется ${f.n(sent)}, прибудет примерно ${f.n(arriving)}${time ? `, ${time} в пути` : ""}`,
  "a11y.announceEvents": "Озвучивать события игры для средств чтения с экрана",
  "focus.actions": "Действия",
  "focus.actionsFor": (_f: Fmt, body: string) => `Действия для ${body}`,
  "focus.targets": "Цели",
  "focus.targetsFor": (_f: Fmt, body: string) => `Цели для ${body}`,
  "focus.selectBody": (_f: Fmt, body: string) => `Выбрать ${body}`,
  "focus.star": "Отметить",
  "focus.unstar": "Снять отметку",
  "focus.starBody": (_f: Fmt, body: string) => `Отметить ${body}`,
  "focus.unstarBody": (_f: Fmt, body: string) => `Снять отметку с ${body}`,
  "focus.starred": "отмечено",
  "focus.filter.starred": "Только отмеченные",
  "focus.selectAll": (_f: Fmt, count: string, noun: string) => `Выбрать все найденные: ${count} ${noun}`,
  "focus.deselectAll": (_f: Fmt, count: string, noun: string) => `Снять выбор со всех найденных: ${count} ${noun}`,
  "focus.showOnMap": (_f: Fmt, body: string) => `${body}, показать на карте`,
  "focus.filters": "Фильтр",
  "focus.filters.active": "Фильтр (включён)",
  "focus.filter.search": "ID или имя",
  "focus.filter.minProbes": "Зондов не менее",
  "focus.filter.minLevel": "Уровень от",
  "focus.filter.maxLevel": "Уровень до",
  "focus.filter.galaxy": "Галактика",
  "focus.filter.galaxyAny": "Любая",
  "focus.filter.galaxyN": (_f: Fmt, id: string) => `Галактика ${id}`,
  "focus.filter.auto": "Автоматизация",
  "focus.filter.clear": "Очистить фильтры",
  "focus.auto.any": "Любая",
  "focus.auto.upgradeOn": "Автоулучшение включено",
  "focus.auto.upgradeOff": "Автоулучшение выключено",
  "focus.auto.attackOn": "Автоатака включена",
  "focus.auto.attackOff": "Автоатака выключена",
  "focus.auto.relayOn": "Переброска включена",
  "focus.auto.relayOff": "Переброска выключена",
  "focus.count": (_f: Fmt, shown: string, total: string, _noun: string) => `Показано: ${shown} из ${total}`,
  "focus.col.distance": "Расст.",
  "focus.bodies.noMatch": "Ничего не соответствует фильтру.",
  "focus.targets.note": "Цели рядом с этим объектом, уже загруженные на карте, от ближайших к дальним.",
  "focus.targets.empty": "В пределах досягаемости пока ничего не загрузилось.",
  "focus.targets.heading": "Цели",
  "focus.targets.count": (_f: Fmt, n: string) => `Целей в списке: ${n}`,
  "focus.rel.self": (_f: Fmt, kind: string) => `Ваш объект: ${kind}`,
  "focus.rel.ally": (_f: Fmt, kind: string) => `Объект клана: ${kind}`,
  "focus.rel.enemy": (_f: Fmt, kind: string) => `Вражеский объект: ${kind}`,
  "focus.rel.neutral": (_f: Fmt, kind: string) => `Нейтральный объект: ${kind}`,
  "focus.target.garrison": (f: Fmt, probes: number) => `${f.n(probes)} ${ru["noun.probe"](f, probes)}`,
  "focus.target.distance": (f: Fmt, cells: number) => `в ${f.n(cells)} кл. отсюда`,
  "focus.target.travel": (_f: Fmt, time: string) => `${time} в пути`,
  "focus.target.toll": (f: Fmt, pct: number) => `${f.n(pct)}% потеряно на границе`,
  "focus.target.outOfRange": "вне досягаемости",
  "focus.target.takesIt": (f: Fmt, probes: number) => `захват: ${f.n(probes)} ${ru["noun.probe"](f, probes)}`,
  "focus.target.levelsUp": (f: Fmt, probes: number) => `повышение уровня: ${f.n(probes)} ${ru["noun.probe"](f, probes)}`,
  "focus.target.send": "Отправить…",
  "focus.target.sendTo": (_f: Fmt, target: string) => `Отправить на ${target}`,

  // ── Модерация ─────────────────────────────────────────────────────────────────────
  "panel.moderation": "Модерация",
  "mod.section": "Модерация",
  "mod.badge": "Mod",
  "mod.action": "Действие",
  "mod.duration": "Срок",
  "mod.reason": "Причина (обязательно)",
  "mod.needsSecond": "Нужен второй модератор. Действие выполнится, когда другой модератор его одобрит.",
  "mod.propose": "Предложить",
  "mod.apply": "Применить",
  "mod.proposed": "Предложение отправлено. Оно выполнится, когда другой модератор его одобрит.",
  "mod.done": "Готово.",
  "mod.failed": "Действие модерации не удалось.",
  "mod.removeDetail": "Всё, чем владеет этот игрок, становится нейтральным, его автоматизации и членство в клане удаляются, а сам он блокируется навсегда вместе со своим адресом электронной почты и устройством.",
  "mod.resetAutomationsDetail": "Удаляет все автоматические переброски и автоулучшения этого игрока и снимает с расписания его шаблоны Командного центра.",
  "mod.kind.warn": "Предупредить",
  "mod.kind.deleteChat": "Удалить сообщение",
  "mod.kind.resetName": "Сбросить имя",
  "mod.kind.mute": "Заглушить",
  "mod.kind.unmute": "Снять заглушение",
  "mod.kind.ban": "Забанить",
  "mod.kind.liftBan": "Снять бан",
  "mod.kind.resetAutomations": "Сбросить автоматизации",
  "mod.kind.remove": "Удалить из игры",
  "mod.kind.grant": "Назначен модератором",
  "mod.kind.revoke": "Больше не модератор",
  "mod.kind.dismissReports": "Жалобы закрыты",
  "mod.kind.unknown": "Неизвестное действие",
  "mod.proposals": "Ждут второго модератора",
  "mod.noProposals": "Предложений нет.",
  "mod.proposedBy": (_f: Fmt, name: string) => `Предложение от ${name}`,
  "mod.withdraw": "Отозвать",
  "mod.approve": "Одобрить",
  "mod.log": "Журнал модерации",
  "mod.noLog": "Действий модерации пока нет.",
  "mod.by": (_f: Fmt, name: string) => `Исполнитель: ${name}`,
  "mod.byTwo": (_f: Fmt, name: string, approver: string) => `Исполнитель: ${name}, одобрение: ${approver}`,
  "mod.owner": "владелец",
  "mod.delete": "Удалить",
  "mod.deleteTitle": "Удалить это сообщение?",
  "mod.chatDeleteReason": "Правила чата",
  "ban.title": "Вы забанены",
  "ban.permanent": "Вас удалили из игры.",
  "ban.until": (_f: Fmt, left: string) => `Бан закончится через ${left}.`,
  "ban.device": "Этот аккаунт или устройство больше не может играть.",
  "ban.reason": (_f: Fmt, reason: string) => `Причина: ${reason}`,
  "ban.automationsRun": "Ваши автоматизации продолжают работать, пока вы забанены.",
  "warning.title": "Предупреждение от модератора",
  "warning.dismiss": "Понятно",
  "player.removed": "Удалён из игры",
  "player.bannedFor": (_f: Fmt, left: string) => `Забанен, закончится через ${left}`,
  "player.mutedFor": (_f: Fmt, left: string) => `Заглушён, закончится через ${left}`,
  "chat.muted": (_f: Fmt, left: string) => `Вы заглушены. Закончится через ${left}.`,
  "fail.chatMuted": "Вы заглушены и не можете писать в чат.",
  "fail.banned": "Вы забанены.",
  "mod.reports": "Жалобы",
  "mod.noReports": "Открытых жалоб нет.",
  "mod.reportCount": (f: Fmt, n: number) => {
    const cat = f.pluralCat(n);
    return cat === "one" ? `${f.n(n)} жалоба` : cat === "few" ? `${f.n(n)} жалобы` : `${f.n(n)} жалоб`;
  },
  "mod.openCard": "Открыть карточку",
  "mod.dismiss": "Закрыть",
  "mod.dismissReason": "Проверено, без действий",
  "report.button": "Пожаловаться",
  "report.title": (_f: Fmt, name: string) => `Пожаловаться на ${name}`,
  "report.detail": "Жалобы видят только модераторы. Жалоба закрывается, когда модератор принимает меры против этого игрока или закрывает её.",
  "report.category": "Причина",
  "report.text": "Что произошло (необязательно)",
  "report.send": "Отправить жалобу",
  "report.sent": "Жалоба отправлена модераторам.",
  "report.failed": "Не удалось отправить жалобу.",
  "report.already": "Вы уже пожаловались на этого игрока.",
  "report.cat.cheating": "Читерство или боты",
  "report.cat.chat": "Оскорбления в чате",
  "report.cat.name": "Неприемлемое имя",
  "report.cat.griefing": "Гриферство",
  "report.cat.other": "Другое",
  "report.cat.automatic": "Автоматически: лимит частоты",

  // ── Заголовок страницы ────────────────────────────────────────────────────────────
  "a11y.pageTitle": "Играть в Swarm MMO",

  // ── Onboarding and HUD redesign ───────────────────────────────────────────────
  "hud.resources": "Ресурсы",
  "hud.creditsTitle": "Кредиты",
  "hud.probesTitle": "Зонды на всех ваших планетах и сколько они производят в минуту",
  "hud.planetsTitle": "Ваши планеты",
  "hud.perMinute": (_f: Fmt, rate: string) => `+${rate}/мин`,
  "rim.empire": "Империя",
  "rim.social": "Общение",
  "topbar.empire": "Империя",
  "topbar.social": "Чат и клан",
  "panel.expandSheet": "Развернуть панель",
  "panel.fullscreen": "Во весь экран",
  "panel.exitFullscreen": "Выйти из полноэкранного режима",
  "panel.collapseSheet": "Свернуть панель",
  "goal.aria": (_f: Fmt, goal: string, progress: string) => `Следующая цель: ${goal}, ${progress}. Показать все задания`,
  "goal.ariaPlain": (_f: Fmt, goal: string) => `Следующая цель: ${goal}. Показать все задания`,
  "quest.conquerPlanet.goal": "Захватите отмеченную планету",
  "quest.expand.goal": "Захватите ещё планеты",
  "quest.gather.goal": "Отправьте зонды между двумя своими планетами",
  "quest.upgradePlanet.goal": "Соберите зонды, чтобы улучшить планету",
  "quest.conquerSun.goal": "Захватите солнце",
  "quest.toast.rewardNext": (_f: Fmt, reward: string, next: string) => `${reward}. Далее: ${next}`,
  "help.title": "Как играть",
  "help.replayTour": "Повторить обзор",
  "help.fullGuide": "Полное руководство",
  "help.tab.basics": "Основы",
  "help.tab.touch": "Касания",
  "help.tab.keys": "Клавиатура",
  "help.basics.garrison.title": "Гарнизон",
  "help.basics.garrison": "Большое число на планете показывает её гарнизон: зонды, которые её защищают. Маленькое число под ним показывает уровень планеты.",
  "help.basics.take.title": "Захват планеты",
  "help.basics.take": "Отправьте больше зондов, чем её гарнизон. Они сражаются по прибытии, и оставшиеся становятся новым гарнизоном.",
  "help.basics.send.title": "Отправка",
  "help.basics.send": "Проведите от своей планеты к цели, выберите число зондов на кольце и нажмите «Отправить». На сенсорном экране можно также коснуться своей планеты, выбрать «Отправить» и коснуться цели.",
  "help.basics.produce.title": "Производство",
  "help.basics.produce": "Каждая ваша планета производит в минуту столько зондов, каков её уровень. Полоса сверху показывает сумму.",
  "help.basics.upgrade.title": "Улучшение",
  "help.basics.upgrade": "Соберите зонды на одной планете, коснитесь или щёлкните по ней и выберите «Улучшить». Меню показывает цену и сколько ждать, пока планета сможет её оплатить. Более высокий уровень производит быстрее.",
  "help.basics.suns.title": "Солнца",
  "help.basics.suns": "Зонды, достигшие солнца, превращаются в суперзонды, а остальное теряется, поэтому для захвата нужен большой рой. Ваши технологии действуют на все ваши планеты и рои, где бы они ни находились.",
  "help.touch.tapPlanet": "Коснитесь своей планеты, чтобы открыть меню: «Отправить», «Улучшить», «Выбрать».",
  "help.touch.drag": "Проведите от своей планеты к другому телу: откроется диск отправки.",
  "help.touch.dial": "На диске поверните ручку или коснитесь кольца, чтобы задать количество, затем нажмите «Отправить».",
  "help.touch.pan": "Проведите по пустому месту, чтобы сдвинуть карту.",
  "help.touch.clear": "Дважды коснитесь пустого места, чтобы снять выделение или отменить начатое «Отправить».",
  "help.touch.pinch": "Масштаб: сведите или разведите пальцы.",
  "help.touch.select": "Включите выбор и проведите рамку, чтобы выбрать несколько планет и отправлять сразу со всех.",
  "help.touch.back": "Потерялись на карте? Откройте «Империя» и нажмите «Быстрый фокус», чтобы вернуться к своим планетам.",
  "tour.resources": "Ваши кредиты, зонды на всех планетах с производством в минуту и число ваших планет.",
  "tour.goal": "Ваша следующая цель. Коснитесь, чтобы увидеть все задания с инструкциями.",
  "tour.empire": "«Империя» показывает ваши планеты и то, что в пути. Выберите там несколько, чтобы отправлять со всех сразу.",
  "tour.help": "«Помощь» объясняет основы, все жесты и все клавиши, не выходя из игры.",
  "tour.count": (f: Fmt, i: number, n: number) => `${f.n(i)} из ${f.n(n)}`,
  "tour.skip": "Пропустить",
  "tour.next": "Далее",
  "tour.done": "Готово",
  "dial.ofStock": (_f: Fmt, stock: string) => `из ${stock}`,
  "dial.summaryRepeat": (_f: Fmt, v: string, unit: string) => `Отправляет запас сюда каждый раз, когда он достигает ${v} ${unit}.`,
  "dial.nothingArrives": "Ничего не прибудет",
  "dial.arrives": (_f: Fmt, n: string, time: string) => `Прибудет через ${time}: ${n}`,
  "dial.arrivesNow": (_f: Fmt, n: string) => `Прибудет: ${n}`,
  "dial.takesIt": "Захватит",
  "dial.levelsUp": "Улучшит",
  "dial.notEnough": "Мало",
  "dial.needs": (_f: Fmt, n: string) => `Отправьте не меньше ${n}`,
  "dial.repeat": "Повтор",
  "dial.repeatTitle": "Продолжать отправлять сюда с этих планет, как только накопится достаточно",
  "map.tagTarget": "Цель",
  "map.tagYou": "Вы",
  "coach.firstSend": "Это ваша планета. Проведите от неё к Цели, отпустите и нажмите «Отправить» или Enter.",
  "coach.firstSendTouch": "Это ваша планета. Проведите от неё к Цели, отпустите палец и нажмите «Отправить». Или коснитесь её, выберите «Отправить» и коснитесь Цели.",
  "coach.hide": "Скрыть",
  "toast.startOnYours": "Отправка начинается с вашей планеты, отмеченной «Вы».",
  "radial.autoUpgrade": "Автоулучшение",
  "radial.upgradeEta": (f: Fmt, minutes: number) => `около ${f.n(minutes)} мин при текущем темпе`,
  "radial.upgradeNever": "не производит",
  "logs.where": (f: Fmt, x: number, y: number) => `в ${f.n(x)}, ${f.n(y)}`,
  "logs.show": "Показать",
  "select.barHint": "Проведите по своим планетам, чтобы выбрать их",
  "select.barAdd": "Добавлять к выбору",
  "select.barDone": "Готово",
  "away.title": (f: Fmt, minutes: number) => `Вас не было ${minutes < 60 ? `${f.n(minutes)} мин` : `${f.n(Math.floor(minutes / 60))} ч ${f.n(minutes % 60)} мин`}`,
  "away.produced": (_f: Fmt, n: string) => `Ваши планеты произвели около ${n} зондов`,
  "away.taken": (f: Fmt, n: number) => `Захвачено: ${f.n(n)}`,
  "away.lost": (f: Fmt, n: number) => `Потеряно: ${f.n(n)}`,
  "away.attacked": (f: Fmt, n: number) => `Атак на вас: ${f.n(n)}, ничего не захвачено`,
  "away.quiet": "На вас никто не нападал.",
  "away.nextGoal": (_f: Fmt, goal: string) => `Далее: ${goal}`,
};

/** The noun the Command Center summary counts, for the subject it ran against. */
/** "час" agreeing with the count, for the boost's duration. */
function ruCredits(f: Fmt, n: number): string {
  return ru["noun.credit"](f, n);
}

function ruDays(f: Fmt, days: number): string {
  const cat = f.pluralCat(days);
  return cat === "one" ? "день" : cat === "few" ? "дня" : "дней";
}

function ruHours(f: Fmt, hours: number): string {
  const cat = f.pluralCat(hours);
  return cat === "one" ? "час" : cat === "few" ? "часа" : "часов";
}

function subjectNoun(f: Fmt, subject: string, count: number): string {
  if (subject === "sun") return ru["noun.sun"](f, count);
  if (subject === "blackhole") return ru["noun.blackhole"](f, count);
  if (subject === "base") return ru["noun.base"](f, count);
  return ru["noun.planet"](f, count);
}
