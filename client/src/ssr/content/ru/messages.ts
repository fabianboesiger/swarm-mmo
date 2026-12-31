// Русские строки интерфейса: навигация, текст кнопок, заголовки таблиц. Отдельные слова
// и фразы без внутренней структуры. Целые предложения живут как проза в pages.ts,
// landing.ts и wiki.ts.
//
// Типизировано как `Messages`, поэтому компилятор укажет на любой пропущенный или
// выдуманный ключ.
import type { Messages } from "../../i18n/messages.js";

export const messages: Messages = {
  nav: {
    play: "Играть",
    wiki: "Вики",
    leaderboard: "Рейтинг",
    language: "Язык",
  },
  footer: {
    play: "Играть в Swarm MMO",
    wiki: "Вики",
    leaderboard: "Таблица лидеров",
    patchNotes: "Патч-ноуты",
    discord: "Discord",
  },
  play: {
    label: "ИГРАТЬ",
    now: "Играть сейчас",
  },
  wiki: {
    readNext: "Читать далее:",
    allTopics: "Все темы",
  },
  genre: {
    hub: "Космические стратегии",
    readNext: "Читать далее:",
    allPages: "Все сравнения",
    readMore: "Больше в вики:",
    /** Над списком страниц жанра внизу посадочной страницы. */
    landingLinks: "Космические стратегии:",
    /** Alt text and caption of the map picture on the genre pages. */
    mapAlt: "Три игрока воюют на карте Swarm MMO: рои зондов летят между планетами с числами и двумя солнцами.",
    mapCaption: "На каждой планете указано число её зондов. Линии показывают рои в полёте.",
  },
  leaderboard: {
    rank: "#",
    player: "Игрок",
    clan: "Клан",
    members: "Участники",
    energy: "Энергия",
    noPlayers: "Пока нет игроков.",
    noClans: "Пока нет кланов.",
    updating: "Таблица лидеров обновляется. Загляните через минуту.",
  },
};
