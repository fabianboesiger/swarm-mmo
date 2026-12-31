// 简体中文界面文案：导航、按钮、表头。
//
// Typed as `Messages`, so the compiler names any key that is missing or invented. Whole
// sentences live in pages.ts, landing.ts, wiki.ts and genre.ts as prose.
import type { Messages } from "../../i18n/messages.js";

export const messages: Messages = {
  nav: { play: "开始游戏", wiki: "维基", leaderboard: "排行榜", language: "语言" },
  footer: {
    play: "开始玩 Swarm MMO",
    wiki: "维基",
    leaderboard: "排行榜",
    patchNotes: "更新日志",
    discord: "Discord",
  },
  play: { label: "开始游戏", now: "立即开始" },
  wiki: { readNext: "继续阅读：", allTopics: "全部条目" },
  genre: {
    hub: "太空策略游戏",
    readNext: "继续阅读：",
    allPages: "全部对比",
    readMore: "维基里还有：",
    /** 放在页脚品类页面列表上方。 */
    landingLinks: "太空策略游戏：",
    /** Alt text and caption of the map picture on the genre pages. */
    mapAlt: "Swarm MMO 地图上三名玩家交战：蜂群在标有数字的行星和两颗恒星之间飞行。",
    mapCaption: "每颗行星上显示其探测器数量，线条表示飞行中的蜂群。",
  },
  leaderboard: {
    rank: "#",
    player: "玩家",
    clan: "战团",
    members: "成员",
    energy: "能量",
    noPlayers: "暂无玩家。",
    noClans: "暂无战团。",
    updating: "排行榜正在更新，请稍后再看。",
  },
};
