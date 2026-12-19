// 首页的简体中文文案：卖点、数据条、场景说明，以及玩家点开始之前会问的问题。
//
// 问答的答案里带 <a> 标签，会原样插入；其余字段都会转义，所以这里写普通的 "&"。
//
// 不含 JSX：Playwright 测试会导入 LANDING_CONTENT。
import { DISCORD_URL, PLAY_PATH } from "../../site.js";
import type { LandingContent, QuestionAnswer } from "../../types.js";

const TITLE = "Swarm MMO —— 免费太空策略网页游戏";
const DESCRIPTION =
  "Swarm MMO 是一款在浏览器里玩的免费太空 MMO 策略游戏，占据行星、派出探针蜂群，让星系黑洞坍缩以换取永久声望。";

const FACTS = [
  { label: "价格", value: "免费" },
  { label: "安装", value: "无需安装，浏览器直接玩" },
  { label: "账户", value: "可选" },
  { label: "世界", value: "持久运行" },
];

const TILES = [
  {
    preset: "expand",
    label: "一颗母星正在夺取周围的无主行星",
    title: "先拿下无主行星",
    description: "夺取无主或敌方行星，扩大你的地盘",
  },
  {
    preset: "sun",
    label: "两名玩家向同一颗争夺中的恒星派出探针",
    title: "守住一颗恒星",
    description: "夺取恒星来积累能量并升级科技",
  },
  {
    preset: "blackhole",
    label: "多颗恒星把超级探针送入黑洞，直到它坍缩",
    title: "让星系坍缩",
    description: "让黑洞坍缩，摧毁整个星系",
  },
];

/**
 * 玩家点第一下之前会问的问题，不是机制问题。页面上的问答和 FAQPage 富摘要都由这一个
 * 数组生成。
 */
const FAQ: QuestionAnswer[] = [
  {
    question: "Swarm MMO 免费吗？",
    answer:
      '免费，而且没有任何东西需要安装。点数是用于外观、表情、颜色和指挥中心的可选货币，永远不会带来探针、产量或战斗力，陨石和任务还会免费发放。见<a href="/zh/wiki/cosmetics">点数与外观</a>。',
  },
  {
    question: "需要注册账户吗？",
    answer:
      "不需要。点开始就以访客身份进入。绑定邮箱可以让进度跨设备保留，消费点数时也需要；访客期间赚到的点数会跟着你进入登录的账户。",
  },
  {
    question: "我下线之后会发生什么？",
    answer:
      '行星照常产出，自动化照常触发，其他玩家也照常进攻。回来时发现地盘比走的时候小，是很正常的结果。见<a href="/zh/wiki/automation">自动化</a>。',
  },
  {
    question: "一个星系能持续多久？",
    answer:
      '没有赛季；现有星系被填满时就会诞生新的。但星系不会自己永远撑下去：黑洞没人驻守，迟早会失稳并清空整个星系，没有人能拿到回报。具体能撑多久见<a href="/zh/wiki/black-holes">黑洞</a>。声望、能量、科技等级、点数和外观都挂在账户上，任何一次坍缩都带不走。',
  },
  {
    question: "手机上能玩吗？",
    answer:
      "能。任何现代移动浏览器都可以运行，拖拽、框选模式和环形菜单在触屏上都能用。添加到主屏幕后，它会以渐进式网页应用的形式安装。",
  },
  {
    question: "其余的去哪里学？",
    answer: `<a href="/zh/wiki">维基</a>用真实数值讲清每一项机制，<a href="${DISCORD_URL}" rel="noopener">Discord</a> 则是各个战团招人的地方。`,
  },
];

export const LANDING_CONTENT: LandingContent = {
  title: TITLE,
  description: DESCRIPTION,
  heroLeadHtml:
    "<b>浏览器里的免费太空策略游戏。</b>占据行星，派出探针蜂群，为一个在你下线后依然运转的星系与其他玩家开战。",
  playNoteHtml: `无需下载，无需注册，直接以访客身份开始。<a href="${PLAY_PATH}?login=1&lang=zh">也可以先登录</a>`,
  aboutHeading: "关于这款游戏",
  aboutHtml: `
<p>Swarm MMO 是一款浏览器<a href="/zh/tai-kong-ce-lue-you-xi/tai-kong-mmo">太空 MMO</a>，只有一种资源和一个操作。属于你的行星产出探针，你把探针拖向想要拿下的目标。没有建造队列，也没有容量上限：一颗行星可以无限期地攒着，而且什么都不会衰减。</p>
<p>你从一颗被无主行星环绕的母星开始，同一个星系里还有恒星，核心处有一个黑洞。恒星产出能量，能量换取科技，而黑洞是唯一的取胜条件。让黑洞坍缩会摧毁整个星系，包括你自己的资产，作为回报则给你一份永久加成。</p>`,
  questionsHeading: "常见问题",
  guidesHeading: "攻略",
  guidesLeadHtml:
    '维基用代码里真实使用的数值记录每一项机制。如果你是从别的游戏过来的，<a href="/zh/tai-kong-ce-lue-you-xi">同类游戏对比页</a>会把它们放在一起比较。',
  closerHeading: "此时此刻就有人在抢行星",
  closerHtml:
    '免费，在浏览器里，无需注册。或者去<a href="/zh/leaderboard">排行榜</a>看看谁领先。',
  facts: FACTS,
  tiles: TILES,
  faq: FAQ,
};
