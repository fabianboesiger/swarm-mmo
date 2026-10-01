// 除维基之外各页面的简体中文文案：维基首页、排行榜和 404。
// 首页文案连同它的数据和问答一起放在 landing.ts。
//
// 句子里带链接的，整句作为一条 HTML 字符串，这样链接可以放到中文需要的位置。
// 见 ../../types.ts 里的说明。
import { DISCORD_URL } from "../../site.js";
import type { LeaderboardContent, NotFoundContent, PatchNotesContent, WikiHubContent } from "../../types.js";

export const WIKI_HUB: WikiHubContent = {
  title: "Swarm MMO 维基 —— 玩法、行星、战斗与威望",
  description:
    "Swarm MMO 怎么玩，附游戏实际使用的数值：行星产出与升级费用、战斗、恒星、黑洞、能量与科技、战团、自动化和操作。",
  heading: "Swarm MMO 维基",
  lead: "免费实时太空策略 MMO《Swarm MMO》的机制、操作与终局攻略。",
  introHtml:
    "<p>Swarm MMO 是一款在浏览器里运行的持久太空策略游戏。你拥有能产出探针的行星，派出蜂群去夺取敌方和无主的星球，占住恒星换取能量，并向着征服整个星系、让它的黑洞坍缩以换取永久威望的目标推进。你下线之后，宇宙照样在运转。</p>",
  guidesHeading: "攻略",
  outroHtml: `从别的游戏过来的？可以在<a href="/zh/tai-kong-ce-lue-you-xi">太空策略游戏</a>里看对比。有问题，或者想找队友？<a href="${DISCORD_URL}" rel="noopener">来 Discord</a>。`,
};

export const LEADERBOARD: LeaderboardContent = {
  title: "排行榜 —— Swarm MMO",
  description:
    "Swarm MMO 实时排行榜：在这款免费的浏览器太空策略 MMO 中，按累计能量排列的顶尖玩家与战团。",
  heading: "Swarm MMO 排行榜",
  lead: "Swarm MMO 中最出色的指挥官与战团，按累计获得的能量排列。",
  introHtml:
    "玩家不断夺取恒星、赢下星系、扩张版图，排行榜也随之变化。你觉得自己能挤进前 100 吗？",
  playersHeading: "顶尖玩家",
  clansHeading: "顶尖战团",
  outroHtml:
    '刚来？<a href="/zh/wiki">Swarm MMO 维基</a>里讲了能量、恒星和黑洞是怎么运作的。',
};

export const PATCH_NOTES: PatchNotesContent = {
  title: "更新日志 —— Swarm MMO",
  description:
    "Swarm MMO 中玩家能察觉到的每一次改动，按日期排列，最新的在前：新机制、平衡调整和修复。",
  heading: "更新日志",
  lead: "Swarm MMO 有什么变化，最新的在前。",
};

export const NOT_FOUND: NotFoundContent = {
  title: "页面不存在 —— Swarm MMO",
  description: "这个页面不存在。来玩 Swarm MMO，一款免费的浏览器太空策略 MMO。",
  heading: "迷失在深空",
  lead: "这个页面已经飘出了射程，这里什么都没有。",
  back: "回到星系",
  outroHtml: '或者去看看<a href="/zh/wiki">维基</a>或<a href="/zh/leaderboard">排行榜</a>。',
};
