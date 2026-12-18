// 简体中文的品类页：类别中心页和挂在它下面的几篇对比。
//
// 这些页面回应的是一次搜索，而不是记录某个机制。读者从"类似 ogame 的游戏"这样的查询过来，
// 对本作一无所知，大约十秒内就会决定要不要继续读下去。所以每一页都先说清楚这是个什么游戏，
// 老老实实和读者搜的那个东西做对比，并且直说它不做什么。只顾推销的页面就成了引导页，也理应
// 被当成引导页处理。
//
// 正文是手写的可信 HTML（<b>/<table> 是有意为之），原样输出。其余字段按文本转义，所以里面
// 写的是普通的 "&"。
//
// 数字只来自 `b`，改一个常量就同时更新所有语言。手写的千分位数字由 numbers.test.ts 拦下。
//
// 不含 JSX：Playwright 测试会导入本模块。
import { PLAY_PATH } from "../../site.js";
import type { Balance } from "../numbers.js";
import type { GenreHubContent, GenrePage } from "../../types.js";

const SUFFIX = " — Swarm MMO";

export function genreHub(b: Balance): GenreHubContent {
  return {
    segment: "tai-kong-ce-lue-you-xi",
    // Query ownership, checked by keywordOwnership.test.ts: the hub owns the space MMO head
    // term since 82da813 (5 Oct 2026). Do not move it to the space-mmo article or the landing.
    title: "浏览器太空 MMO 与策略游戏" + SUFFIX,
    description:
      "太空 MMO 对比：OGame、EVE Online、DarkOrbit 与 Swarm MMO，按下载、节奏和持久世界比较，另附浏览器太空策略游戏。",
    heading: "浏览器太空 MMO 与太空策略游戏",
    lead: "这个品类的两半、区分它们的四个问题，以及 Swarm MMO 的位置。",
    introHtml: `
<p>浏览器上的太空策略其实包含两类差别不小的游戏，而人们说"想找个跟我以前玩的那款差不多的"时，多半就取决于他们指的是哪一类。</p>

<h2>两类游戏</h2>
<p><b>按时钟推进的帝国经营。</b>你有一颗行星，把建筑排进队列，等一座矿场造完，派出的舰队几小时后才到。参照物是 OGame，这个品类大多保留了它的形状：好几种资源、一棵研究树、一条建造队列、一个可以协同的联盟。一次上线就是花几分钟排好队列，而等待无论你看不看着都在走。</p>
<p><b>实时争地。</b>你把单位从一颗行星拖到另一颗，交战在抵达时几秒内结算。参照物是 Galcon。产出是自动的，没有队列，唯一的决定就是把手上已有的派到哪里去。一局多长，一次游戏就多长。</p>
<p>Swarm MMO 是跑在前一类时钟上的后一类形状。探针是唯一的资源，拖动是你下的唯一命令，但星系是持久且共享的：每一股蜂群穿过的地图，同一时间也有别人在上面争夺，这让它是一款<a href="/zh/tai-kong-ce-lue-you-xi/tai-kong-mmo">太空MMO</a>，而不是一局打完就结束的对局。</p>

<h2>太空 MMO 一览</h2>
<table>
<thead><tr><th>游戏</th><th>下载</th><th>节奏</th><th>持久世界</th></tr></thead>
<tbody>
<tr><td>OGame</td><td>不需要，浏览器</td><td>建造队列，舰队要飞几小时</td><td>是，多个宇宙</td></tr>
<tr><td>EVE Online</td><td>需要，PC 客户端</td><td>实时飞行与战斗</td><td>是，一个共享服务器</td></tr>
<tr><td>DarkOrbit</td><td>需要，游戏客户端</td><td>实时舰船战斗</td><td>是，多个服务器</td></tr>
<tr><td>Swarm MMO</td><td>不需要，浏览器和手机</td><td>实时蜂群，没有建造队列</td><td>是，没有赛季的星系</td></tr>
</tbody>
</table>
<p><a href="/zh/tai-kong-ce-lue-you-xi/lei-si-ogame-de-you-xi">OGame 对比</a>详细讲了第一行。</p>

<h2>值得问的四个问题</h2>
<p>这个品类的截图看起来都差不多。真正改变实际玩法的是下面这些差别。</p>
<p><b>你不在的时候它还在跑吗？</b>在 Swarm MMO 里，L 级的行星每分钟产 L 个探针，你连不连着都一样，最高到 ${b.maxPlanetLevel} 级，而且什么都不会衰减。一颗行星可以守着一堆存货放一个星期。别人的行星同理，所以回来时发现帝国比走的时候小，是常见结果而不是 bug。</p>
<p><b>能花钱买强度吗？</b>点数能买外观、表情、颜色，以及指挥中心面板，最低 ${b.commandCentreDayCredits} 点数管 1 天，或 ${b.commandCentreCredits} 点数管 ${b.commandCentreDays} 天。它们从不购买探针、产量或战斗力。陨石给 ${b.meteoriteReward} 点数，开局的五个任务各给 ${b.questReward} 点数，所以一分钱不花也够得着这套货币。</p>
<p><b>它会结束吗？</b>不少浏览器策略游戏按赛季运行，每季结束时把所有人清空。Swarm MMO 没有赛季，它有胜利条件：持有一个星系里的每颗恒星，夺下核心的黑洞，在上面囤够 ${b.collapseThreshold} 个巨型探针，然后坍缩它。坍缩会摧毁那个星系，包括你自己的行星，并永久提高此后你名下每颗恒星的能量产出。星系也可能自己走到尽头：没有驻军的黑洞会在第 ${b.instabilityDays} 天失稳，最终把星系坍缩掉，没有人能拿到回报。</p>
<p><b>手机上能玩吗？</b>拖动、框选模式和径向菜单在设计时就同时考虑了触屏和鼠标，网站也可以作为渐进式网页应用添加到主屏幕。没有另一个落后于桌面版的手机版。</p>

<h2>数字从哪来</h2>
<p>本页每一个数字都出自游戏自己的常量。其余的由 <a href="/zh/wiki">wiki</a> 记录：产出和升级费用见<a href="/zh/wiki/planets">行星</a>，一场交战如何结算见<a href="/zh/wiki/attacking">攻击</a>，通向坍缩的完整路线见<a href="/zh/wiki/black-holes">黑洞</a>。</p>`,
    comparisonsHeading: "如果你以前玩的是别的",
    questionsHeading: "常见问题",
    guidesHeading: "指南",
    guidesLeadHtml:
      'wiki 用代码里的实际数字记录每一项机制。<a href="/zh/wiki">全部条目</a>。',
    faq: [
      {
        question: "最好的浏览器太空策略游戏是哪一款？",
        answer:
          '没有唯一答案，因为这个品类分成慢节奏的帝国经营和快节奏的争地两半，适合的是不同的人。想要队列、研究和几小时才到的舰队，那你要找的是 OGame 那一支。想要只下一种命令、几秒内看到结果，Swarm MMO 或 Galcon 更接近。差别在<a href="/zh/tai-kong-ce-lue-you-xi/lei-si-ogame-de-you-xi">OGame 对比</a>里写得很清楚。',
      },
      {
        question: "浏览器策略游戏是不是都氪金变强？",
        answer:
          "不少确实如此，具体说就是花钱能买到产量或建造速度。在投入时间之前，值得先看看一款游戏的货币到底能做什么。在 Swarm MMO 里，点数买的是外观和一个界面面板，买不到任何影响交战的东西。",
      },
      {
        question: "玩 Swarm MMO 需要安装什么吗？",
        answer:
          "不需要。它在桌面或手机的任何现代浏览器里都能跑，不用注册就能以访客身份出生。绑定邮箱可以让进度跨设备保留。",
      },
      {
        question: "一次玩多久？",
        answer:
          "你想玩多久就多久。派出一股蜂群、看着它落地用不了一分钟，自动化则能在两次上线之间维持一个帝国。终局是以天计的，不是以分钟计的。",
      },
    ],
  };
}

export function genrePages(b: Balance): GenrePage[] {
  return [
    {
      page: "space-mmo",
      slug: "tai-kong-mmo",
      nav: "免费太空 MMO",
      // Query ownership, checked by keywordOwnership.test.ts: this article takes the
      // shared-galaxy angle so it does not compete with the hub or the landing page. 2db5eb9
      // gave it the landing title and both pages slipped; do not repeat that.
      title: "共享同一个星系的太空 MMO" + SUFFIX,
      description:
        "所有玩家共享一个持久星系，直接在浏览器里玩：战团、实时排行榜，不用下载也不用注册。免费。",
      heading: "免费浏览器太空 MMO",
      lead: "它的大型多人体现在哪里、一次上线是什么样子，以及要花多少钱。",
      body: `
<p>Swarm MMO 是一款免费的浏览器太空 MMO，一款设定在螺旋星系里的实时策略游戏。所有玩家同时在同一张地图上，没人盯着的时候地图也照样运转，你拿下的东西在被别人夺走之前一直是你的。它在桌面或手机的浏览器标签页里运行。</p>

<h2>什么让它算一款 MMO</h2>
<ul>
<li><b>一个共享世界。</b>没有实例、大厅或私人对局。你出生在一个实时星系里，身边就是其他玩家，现有星系住满后会开放新的。</li>
<li><b>持久性。</b>L 级的行星每分钟产 L 个探针，你在不在线都一样，最高到 ${b.maxPlanetLevel} 级。别的玩家的行星同理，所以地图在你不在时也会变化。</li>
<li><b>战团。</b>成员之间互相增援而不是攻击，共享一个战团聊天频道；当战团合起来持有一个星系里的每颗恒星时，这个星系就算被占领了。</li>
<li><b>公开排名。</b><a href="/zh/leaderboard">排行榜</a>按累计获得的能量给玩家和战团排名。</li>
</ul>

<h2>探针，不是飞船</h2>
<p>只有一种单位：探针。行星产出的是探针，你派出去的是探针，交战的也是探针。没有舰船类型，没有编队可搭配，也没有什么可驾驶。你从自己的一颗行星拖向目标，选定派出多少探针，它们就会作为一股蜂群飞过去。抵达后与驻军交战，如果你剩下的比对方多，行星就归你了。</p>
<p>还有两种更大的单位，由探针折算而来。恒星把 ${b.superProbeCost} 个探针折算成 1 个超级探针，黑洞把 ${b.megaProbeCost} 个超级探针折算成 1 个巨型探针。终局要用这些来支付。</p>

<h2>典型的一次上线</h2>
<p>打开标签页，看看你不在时的日志，然后决定把行星产出的东西送到哪里去。拿下一颗无主行星用不了一分钟。自动化可以自己升级行星、派出探针，所以一次上线可以是花两分钟看看边界，也可以是花一整晚推进邻居的地盘。</p>

<h2>要花多少钱</h2>
<p>不花钱。开始不用下载也不用注册：你以访客身份出生，之后可以绑定邮箱，让帝国跨设备保留。点数能买外观、表情、颜色和指挥中心面板，从不购买探针或战斗力。陨石给 ${b.meteoriteReward} 点数，开局的五个任务各给 ${b.questReward} 点数，所以点数可以在游戏里赚到。</p>

<h2>星系怎么结束</h2>
<p>每个星系都能被赢下来。持有里面的每颗恒星，夺下核心的黑洞，在上面囤够 ${b.collapseThreshold} 个巨型探针，然后坍缩它。坍缩会摧毁这个星系，包括你自己的行星，并永久提高你名下每颗恒星此后的能量产出。威望、科技、点数和外观都留在账号上，而且总有另一个星系可以出生进去。</p>
<p>在浏览器里以访客身份<a href="${PLAY_PATH}">开始游戏</a>。</p>`,
      questionsHeading: "常见问题",
      faq: [
        {
          question: "Swarm MMO 免费玩吗？",
          answer:
            "是的，完全免费。点数是可选的，用来买外观和一个界面面板，而且不花钱也能在游戏里赚到。",
        },
        {
          question: "Swarm MMO 里有飞船吗？",
          answer:
            "没有舰船类型。单位是探针，探针以蜂群的形式移动：从你的一颗行星拖向目标，选定的探针就会飞过去。蜂群在这里扮演的是其他太空 MMO 里舰队的角色，只有一种单位，无需编队。",
        },
        {
          question: "能和朋友一起玩吗？",
          answer:
            "能。创建或加入一个战团：战团成员之间互相增援而不是攻击，一个战团能拿下单人玩家拿不下的星系。创建或加入战团需要验证邮箱。",
        },
        {
          question: "我下线后行星会怎样？",
          answer:
            "行星照常产出，也可能被攻击。自动化能在你不在时继续升级和派出探针，回来后日志会显示发生了什么。",
        },
      ],
      wikiLinks: ["getting-started", "clans", "black-holes", "cosmetics"],
    },
    {
      page: "like-ogame",
      slug: "lei-si-ogame-de-you-xi",
      nav: "类似 OGame 的游戏",
      title: "类似 OGame 的游戏：浏览器里，没有建造队列" + SUFFIX,
      description:
        "5 款类似 OGame 的游戏：Astro Empires、Hades' Star、EVE Online、Travian 和没有建造队列的 Swarm MMO。",
      heading: "类似 OGame 的游戏",
      lead: "与 OGame 最接近的是 Astro Empires 和 Hades' Star。Swarm MMO 保留了共享宇宙和联盟，去掉了建造队列。",
      body: `
<p>离开 OGame 的人，通常想在别处找到同样这四样：下线后仍在运转的宇宙、可以一起行动的联盟、需要真实时间才能抵达的进攻，以及不用装任何东西。这四样 Swarm MMO 都有。在其余几乎每一方面，它都是一款更小、更钝的游戏，这就是老实的结论。</p>

<h2>逐项对照</h2>
<table>
<thead><tr><th></th><th>OGame</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>资源</td><td>金属、晶体、重氢、能量</td><td>探针，以及来自恒星的能量</td></tr>
<tr><td>建造队列</td><td>游戏的核心</td><td>没有。产出是自动的</td></tr>
<tr><td>离线产出</td><td>有</td><td>有，最高等级每分钟 ${b.maxPlanetLevel} 个探针</td></tr>
<tr><td>舰队航行</td><td>几分钟到几小时</td><td>几秒，跨星系边界更久</td></tr>
<tr><td>战斗</td><td>舰队编成、多轮、残骸</td><td>蜂群大的赢，剩下的守住行星</td></tr>
<tr><td>联盟</td><td>带职级的联盟</td><td>带职级和共享视野的战团</td></tr>
<tr><td>终局</td><td>没有尽头</td><td>坍缩一个星系的黑洞</td></tr>
<tr><td>单次时长</td><td>几分钟，一天数次</td><td>几分钟，或两次之间交给自动化</td></tr>
<tr><td>安装</td><td>浏览器</td><td>浏览器</td></tr>
</tbody>
</table>

<h2>真正不同的地方</h2>
<p>OGame 的深度在于准备。造什么、按什么顺序、针对哪个邻居，都由你决定，一次突袭是几天前布下的计划的兑现。Swarm MMO 没有这套机器。每颗行星产出的东西一样，每条命令都是同一条命令，要决定的是在哪里和什么时候，而不是造什么。</p>
<p>另一个差别是时钟。一股蜂群几秒就落地，所以边界可能在你眼皮底下移动。慢时钟在别处：科技用你持有的恒星产出的能量来买，能升到 ${b.maxTechLevel} 级，升满一条要 ${b.techRunTotal} 点能量，这是以天计的目标。跨越星系边界要损失蜂群的一部分，多少取决于对面星系，对仍处于头 ${b.gracePeriodDays} 天保护期内的星系则是全部，所以即便没有什么东西要飞几个小时，地图上依然有真实的距离。</p>

<h2>Swarm MMO 没有的东西</h2>
<ul>
<li><b>没有侦察。</b>行星在你视野里，你就能看见上面有多少；没有派出去打报告的探测器，也没有什么可藏。</li>
<li><b>没有舰队编成。</b>只有一种单位。一场交战由抵达的数量决定，而不是由它们是什么决定。</li>
<li><b>没有研究队列。</b>科技是一棵树，包含探针科技、基地科技和场效应，用能量购买，买下即生效。</li>
<li><b>没有贸易、市场或远征。</b>没有东西是从别的玩家那里买来的，舰队除了打向某个目标之外无处可去。</li>
<li><b>没有月球或残骸场。</b>被打光的蜂群什么都不留下。</li>
</ul>
<p>如果你喜欢的正是 OGame 的这些部分，更接近的选择是 Hades' Star 和 Astro Empires，两者都保留了队列和舰队细节。对那个念想来说 Swarm MMO 是错的游戏，硬说不是也没意义。</p>

<h2>其他类似 OGame 的游戏</h2>
<ul>
<li><b>Astro Empires.</b> 浏览器太空 MMO，有基地、多种资源、研究，舰队需要真实时间飞行。结构上与 OGame 最接近。</li>
<li><b>Hades' Star.</b> 手机和 PC 上的太空策略，有殖民地、贸易路线，以及承担联盟角色的公司。</li>
<li><b>EVE Online.</b> 一个共享宇宙，经济系统很深，但需要下载客户端，而且你是驾驶一艘船，而不是从上方经营帝国。</li>
<li><b>Travian.</b> 同样的浏览器模式：资源、建造队列和联盟，背景是古代而不是太空。</li>
<li><b>Swarm MMO.</b> 浏览器里的持久共享星系，只有一种资源，没有建造队列，进攻几秒落地。</li>
</ul>

<h2>什么能带过来</h2>
<p>迁移得最好的习惯是边界意识。你附近的行星换了颜色，说明有人正朝你扩张，而应对方式和从前一样：加固你打算守住的那些，然后升级它们。一次升级要 100 &times; 等级&sup2; 个探针，也就是 2 级 ${b.upgradeToLevel2} 个，3 级 ${b.upgradeToLevel3} 个，4 级 ${b.upgradeToLevel4} 个，最高到 ${b.maxPlanetLevel} 级。</p>
<p>战团的运作和联盟一样。成员共享视野，可以互相增援行星；当战团合起来持有一个星系里的每颗恒星时，这个星系就算被征服了，黑洞也因此变得可以夺取。</p>
<p><a href="${PLAY_PATH}">开始游戏</a>不花钱也不用注册，所以想弄清楚这笔取舍适不适合你，最便宜的办法大约是五分钟。</p>`,
      questionsHeading: "常见问题",
      faq: [
        {
          question: "有哪些类似 OGame 的游戏？",
          answer:
            "Astro Empires 在结构上最接近：浏览器太空 MMO，有资源、研究和慢速舰队。Hades' Star 和 EVE Online 在手机和 PC 上保留了共享宇宙。Swarm MMO 保留了浏览器和联盟，去掉了建造队列。",
        },
        {
          question: "Swarm MMO 像 OGame 吗？",
          answer:
            "结构上像：持久共享的宇宙、离线也在走的产出、战团，以及不用装客户端。细节上不像：没有建造队列，资源从四种变成一种，进攻是几秒而不是几小时落地。",
        },
        {
          question: "Swarm MMO 有 OGame 那样的建造队列和研究吗？",
          answer: `没有队列。产出是自动的，速率由行星等级决定。科技是有的，用你持有的恒星产出的能量来买，能升到 ${b.maxTechLevel} 级，按一棵带前置条件的树排列，买下就立刻生效。`,
        },
        {
          question: "我离线的时候会被打吗？",
          answer:
            "会。星系持续运转，你关掉标签页其他玩家并不会停下来。自动化可以在你不在时防守和扩张，回来后日志会告诉你发生了什么。",
        },
        {
          question: "Swarm MMO 的宇宙有终点吗？",
          answer: `有，而且是胜利条件，不是定期清档。持有一个星系里的每颗恒星，拿下核心的黑洞，囤够 ${b.collapseThreshold} 个巨型探针再坍缩它。你的威望、能量、科技、点数和外观都能挺过坍缩，星系挺不过。`,
        },
      ],
      wikiLinks: ["clans", "energy-and-tech", "automation", "black-holes"],
    },
    {
      page: "like-travian",
      slug: "lei-si-travian-de-you-xi",
      nav: "类似 Travian 的游戏",
      title: "类似 Travian 的游戏：5 款浏览器策略游戏" + SUFFIX,
      description:
        "5 款类似 Travian 的游戏：Travian: Kingdoms、Tribal Wars、Ikariam、OGame 和 Swarm MMO。",
      heading: "类似 Travian 的游戏",
      lead: "与 Travian 最接近的是 Tribal Wars 和 Ikariam。Swarm MMO 保留了持久的浏览器世界和联盟，把它搬到太空并加快了节奏。",
      body: `
<p>Travian 是这个品类赖以成长的浏览器策略游戏之一：一座村庄、四种资源、一条建造队列、要走上几个小时的部队，以及一个决定服务器上大部分事情的联盟。Swarm MMO 保留了持久共享的世界和联盟，去掉了几乎其他一切，并把它搬到了太空。</p>

<h2>逐项对照</h2>
<table>
<thead><tr><th></th><th>Travian</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>场景</td><td>古代的村庄</td><td>行星、恒星与黑洞</td></tr>
<tr><td>资源</td><td>木材、粘土、铁、粮食</td><td>探针，以及来自恒星的能量</td></tr>
<tr><td>建造队列</td><td>游戏的核心</td><td>没有。产出是自动的</td></tr>
<tr><td>单位</td><td>多个种族与多种单位类型</td><td>一种单位：探针</td></tr>
<tr><td>行军</td><td>几分钟到几小时</td><td>几秒，跨星系边界更久</td></tr>
<tr><td>联盟</td><td>带外交的联盟</td><td>带职级、共享视野和互不侵犯条约的战团</td></tr>
<tr><td>世界的终点</td><td>世界奇迹完工，赛季结束</td><td>一个黑洞坍缩，结束一个星系</td></tr>
<tr><td>付费货币</td><td>金币，用于加速和产量加成</td><td>点数，用于外观和一个界面面板</td></tr>
<tr><td>安装</td><td>浏览器</td><td>浏览器</td></tr>
</tbody>
</table>

<h2>有什么变了</h2>
<p>Travian 是一款经济游戏，上面盖了一层战争。你要提前好几天规划田地、仓库和部队产出，一次成功的进攻是一长串准备工作的结果。Swarm MMO 没有经济可规划。每颗行星按等级设定的速率产出探针，升一级要 ${b.upgradeCostPerLevel} &times; 等级&sup2; 个探针，要决定的是把手上的东西送到哪里去、什么时候送。</p>
<p>节奏也由此而来。一股蜂群几秒就能穿过星系，边界可能在你眼前移动。真正要花几天的是终局：科技用恒星产出的能量购买，升满到 ${b.maxTechLevel} 级要 ${b.techRunTotal} 点能量；星系坍缩需要拿下里面的每颗恒星。</p>
<p>两款游戏都会主动结束一个世界。在 Travian 里，赛季在世界奇迹完工时结束，下一个服务器从零开始。在 Swarm MMO 里，一个星系在它的黑洞坍缩时结束，宇宙的其余部分照常运转，威望、科技和点数都留在账号上。</p>

<h2>Swarm MMO 没有的东西</h2>
<ul>
<li><b>没有资源经济。</b>没有田地、仓库、商人或粮食消耗。</li>
<li><b>没有单位名录。</b>没有种族、侦察兵或攻城器械。一场交战由抵达的探针数量决定。</li>
<li><b>没有英雄、绿洲或神器。</b></li>
<li><b>外交仅限条约。</b>战团成员是盟友，两个战团可以缔结互不侵犯条约，其他所有人都可以被进攻。</li>
</ul>
<p>如果留住你的是那套经济系统，<a href="/zh/tai-kong-ce-lue-you-xi/lei-si-ogame-de-you-xi">OGame 对比</a>介绍的是保留了它的太空游戏。Swarm MMO 适合的是那份习惯里关于地盘和联盟的部分。</p>

<h2>其他类似 Travian 的游戏</h2>
<ul>
<li><b>Travian: Kingdoms.</b> Travian 自己的第二个版本，在熟悉的村庄之上加了王国和总督。</li>
<li><b>Tribal Wars.</b> 有村庄、资源、部队和部落的浏览器游戏，几乎每一方面都与 Travian 接近。</li>
<li><b>Ikariam.</b> 以岛屿为背景的浏览器游戏，有资源、建造队列和联盟，节奏更慢，更偏经济。</li>
<li><b>OGame.</b> 同样的结构搬到太空：多种资源、建造队列，以及要飞几个小时的舰队。</li>
<li><b>Swarm MMO.</b> 浏览器里的持久共享星系，只有一种资源、一种单位，进攻几秒落地。</li>
</ul>

<h2>什么能带过来</h2>
<p>读地图的能力。你附近行星换颜色，和邻居的村庄朝你这边扩张是同一种信号，应对方式也一样：加固你打算守住的那些，再把它们升级。战团的运作方式和联盟一样，只有当战团持有一个星系里的每颗恒星时，这个星系才算赢下来。</p>
<p>在浏览器里<a href="${PLAY_PATH}">开始游戏</a>不花钱，也不用注册。</p>`,
      questionsHeading: "常见问题",
      faq: [
        {
          question: "有哪些类似 Travian 的游戏？",
          answer:
            "Tribal Wars 和 Ikariam 在浏览器里保留了 Travian 的村庄或岛屿、资源和建造队列，Travian: Kingdoms 是它自己的第二个版本。OGame 把同样的结构搬到太空。Swarm MMO 保留了共享世界和联盟，经济系统精简得多。",
        },
        {
          question: "Swarm MMO 像 Travian 吗？",
          answer:
            "结构上像：一个所有人共享的持久浏览器世界，短时间上线来玩，还有联盟。细节上更简单：一种资源，一种单位，没有建造队列，进攻几秒就能落地。",
        },
        {
          question: "Swarm MMO 会像 Travian 服务器那样按赛季运行吗？",
          answer: `没有固定赛季。一个星系在玩家坍缩其黑洞时结束，或者在没人驻守的黑洞从第 ${b.instabilityDays} 天起失稳时结束。其他星系不受影响，你的账号会保留威望、科技、点数和外观。`,
        },
        {
          question: "在 Swarm MMO 里花钱能加快进度吗？",
          answer:
            "不能。点数买的是外观、表情、颜色和指挥中心面板，从不购买探针、产量、建造时间或战斗力。",
        },
        {
          question: "有更接近 Travian 的太空游戏吗？",
          answer:
            '有 OGame，它保留了 Travian 的大部分结构：多种资源、建造队列，以及要飞好几个小时的舰队。<a href="/zh/tai-kong-ce-lue-you-xi/lei-si-ogame-de-you-xi">OGame 对比</a>里写了 Swarm MMO 和它的共通之处。',
        },
      ],
      wikiLinks: ["clans", "planets", "attacking", "black-holes"],
    },
    {
      page: "like-galcon",
      slug: "lei-si-galcon-de-you-xi",
      nav: "类似 Galcon 的游戏",
      title: "类似 Galcon 的游戏：5 款行星征服游戏" + SUFFIX,
      description:
        "5 款类似 Galcon 的游戏：Auralux、Eufloria、Mushroom Wars 2、State.io 和 Swarm MMO。",
      heading: "类似 Galcon 的游戏",
      lead: "与 Galcon 最接近的是 Auralux 和 Eufloria。Swarm MMO 用同样的操作，放在一个和所有人共享的星系里，而不是一局私人对战。",
      body: `
<p>把这个操作定下来的游戏是 Galcon：从你的一颗行星拖到你想要的那颗，上面的一部分兵力飞过去开打。Swarm MMO 用的是同一个操作。它改的是围绕这个操作的一切，也就是一局，而不是一条机制。</p>

<h2>逐项对照</h2>
<table>
<thead><tr><th></th><th>Galcon</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>核心命令</td><td>在行星之间拖动</td><td>在行星之间拖动</td></tr>
<tr><td>时长</td><td>一局，几分钟</td><td>没有赛季，但星系终会结束</td></tr>
<tr><td>对手</td><td>寥寥几个，或电脑</td><td>星系里的所有人，同时</td></tr>
<tr><td>地图</td><td>每局生成</td><td>一个共享的螺旋星系，住满再开新的</td></tr>
<tr><td>容量</td><td>行星会满</td><td>没有上限，也不衰减</td></tr>
<tr><td>成长</td><td>局与局之间没有</td><td>账号上的能量、科技、威望</td></tr>
<tr><td>离线</td><td>一局结束</td><td>产出和自动化继续</td></tr>
<tr><td>获胜</td><td>占住地图</td><td>坍缩一个星系的黑洞</td></tr>
</tbody>
</table>

<h2>持久化改变了什么</h2>
<p>在一局里没有"攒"这回事。到局末，你手上的东西要么已经投出去，要么就浪费了。Swarm MMO 没有容量上限，也没有衰减，所以一颗行星可以无限期地守着存货，等待成了一种真正的策略。一颗 ${b.maxPlanetLevel} 级行星每分钟往那堆存货里加 ${b.maxPlanetLevel} 个探针，你在不在都一样。</p>
<p>它也改变了犯错的代价。输掉的一局几分钟就过去了；丢掉的边界则要和你相邻地过下去。这是双向的，因为一个扩张过头的邻居，就是你接下来一整周都能推动的一条边界。</p>
<p>恒星和黑洞在 Galcon 里没有对应物。恒星产出能量，能量买科技，派往恒星的探针在抵达时按 ${b.superProbeCost} 比 1 折算成超级探针。超级探针在黑洞处再按 ${b.megaProbeCost} 比 1 折算成巨型探针，而你持有的黑洞上有 ${b.collapseThreshold} 个巨型探针时就能坍缩这个星系。</p>

<h2>Swarm MMO 没有的东西</h2>
<ul>
<li><b>没有对局。</b>没有什么可排队，也没有大厅。你直接出生在实时地图上。</li>
<li><b>没有电脑对手。</b>无主行星有驻军，但除了别的玩家，没有东西会刻意跟你作对。</li>
<li><b>没有单人战役或解谜模式。</b></li>
<li><b>没有固定的对局时长。</b>如果你想要一款坐一趟电车就能打完的游戏，这个形状不对。</li>
</ul>
<p>Galcon 本身仍然是短小自足形态最干净的版本。</p>

<h2>其他类似 Galcon 的游戏</h2>
<ul>
<li><b>Auralux.</b> 恒星产出单位，相遇时一对一抵消。关卡很短，多数对战 AI，有手机和 PC 版。</li>
<li><b>Eufloria.</b> 平静的单人游戏，把幼苗派往小行星之间，有 PC、主机和手机版。</li>
<li><b>Mushroom Wars 2.</b> 在建筑之间派出单位，可以在线对战其他玩家，有手机和 PC 版。</li>
<li><b>State.io.</b> 在手机上同样的领地间划动，关卡很短，对手是机器人。</li>
<li><b>Swarm MMO.</b> 浏览器里的 Galcon 式拖动，放在所有玩家共享的一个持久星系上。</li>
</ul>

<h2>带着 Galcon 的习惯上手</h2>
<p>肌肉记忆可以直接迁移，有两个习惯需要调整。扩张得比一局里值得的更狠，因为你拿下的每颗行星，只要守得住就一直在复利。另一个是升级，这在 Galcon 里没有对应物：100 &times; 等级&sup2; 个探针买一级，也就是 2 级 ${b.upgradeToLevel2} 个、3 级 ${b.upgradeToLevel3} 个，而更高的等级是永久更高的产率，不是一次性的收益。</p>
<p>在浏览器里以访客身份<a href="${PLAY_PATH}">开始游戏</a>，什么都不用装。</p>`,
      questionsHeading: "常见问题",
      faq: [
        {
          question: "有哪些类似 Galcon 的游戏？",
          answer:
            "Auralux 和 Eufloria 保留了短小自足的形态。Mushroom Wars 2 加入了在线对战，State.io 把划动搬到手机上。Swarm MMO 用同样的拖动，放在所有玩家共享的持久星系上。",
        },
        {
          question: "Swarm MMO 和 Galcon 一样吗？",
          answer:
            "核心命令一样：从你的行星拖向目标，一部分探针飞过去。区别在于地图是持久共享的而不是一局，所以产出、升级和地盘都会在两次上线之间延续下去。",
        },
        {
          question: "Swarm MMO 里有短局吗？",
          answer:
            "没有。没有赛季也没有大厅。一个星系迟早会结束，无论是被玩家坍缩，还是放任它失稳，但新的星系会立刻出现，你上线的时间本身想多短就多短。",
        },
        {
          question: "行星会像 Galcon 里那样满吗？",
          answer:
            "不会。没有容量限制，也没有衰减，所以一颗行星可以守着任意大的存货。这让攒兵成了真正的选项而不是浪费。",
        },
        {
          question: "能和电脑对战 Swarm MMO 吗？",
          answer:
            "不能。无主行星有驻军、需要打下来，但每一个会主动针对你的对手都是另一名玩家。",
        },
      ],
      wikiLinks: ["getting-started", "attacking", "planets", "suns"],
    },
    {
      page: "like-eufloria",
      slug: "lei-si-eufloria-de-you-xi",
      nav: "类似 Eufloria 的游戏",
      title: "类似 Eufloria 的游戏：4 款蜂群策略游戏" + SUFFIX,
      description:
        "4 款类似 Eufloria 的游戏：Galcon、Auralux、Mushroom Wars 2 和 Swarm MMO。",
      heading: "类似 Eufloria 的游戏",
      lead: "与 Eufloria 最接近的是 Galcon 和 Auralux。Swarm MMO 把蜂群派往太空星体之间，对手是人而不是战役关卡。",
      body: `
<p>Eufloria 是一款安静的单人策略游戏，讲的是种子。小行星上的树会长出种子，你把种子派往别的小行星，抵达数量够多时就能拿下那颗小行星，种上自己的树。Swarm MMO 跑的是同一套循环，换成了探针和行星，并把它放到了一个有其他玩家在争夺的星系里。</p>

<h2>逐项对照</h2>
<table>
<thead><tr><th></th><th>Eufloria</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>单位</td><td>树长出的种子</td><td>行星产出的探针</td></tr>
<tr><td>命令</td><td>在小行星之间派送种子</td><td>在行星之间拖动探针</td></tr>
<tr><td>单位属性</td><td>由长出它们的小行星决定</td><td>一种单位；科技会改变数值</td></tr>
<tr><td>地图</td><td>战役里的一关</td><td>一个持久共享的星系</td></tr>
<tr><td>对手</td><td>AI 帝国</td><td>其他玩家</td></tr>
<tr><td>进度</td><td>解锁关卡</td><td>账号上的能量、科技与威望</td></tr>
<tr><td>离线</td><td>游戏暂停</td><td>产出和自动化继续</td></tr>
<tr><td>平台</td><td>PC、PlayStation、移动端</td><td>任何浏览器，桌面或手机</td></tr>
</tbody>
</table>

<h2>共享地图改变了什么</h2>
<p>Eufloria 可以慢慢来，因为没有什么在催你。Swarm MMO 保留了一部分这种从容：一颗行星可以无限期地囤着存货，什么都不会衰减。但边界另一边是一个同样在攒东西的人。${b.maxPlanetLevel} 级的行星每分钟往存货里加 ${b.maxPlanetLevel} 个探针，你在不在线都一样，对方的行星也是如此。</p>
<p>Eufloria 里的树，对应的是这里的升级。升一级要 ${b.upgradeCostPerLevel} &times; 等级&sup2; 个探针，也就是 2 级 ${b.upgradeToLevel2} 个、3 级 ${b.upgradeToLevel3} 个，每一级都是永久更高的产率。恒星取代了那些更稀有的小行星：它们按 ${b.superProbeCost} 比 1 把探针折算成超级探针，并产出能量用来买科技。</p>

<h2>Swarm MMO 没有的东西</h2>
<ul>
<li><b>没有战役或剧情。</b>你直接出生在一个实时星系里。</li>
<li><b>没有 AI 对手。</b>无主行星有驻军，但除了其他玩家没有什么会主动攻击你。</li>
<li><b>没有树的种类。</b>行星靠等级区分，而不是靠上面长了什么。</li>
<li><b>没有暂停。</b>你关掉标签页，星系照样运转。</li>
</ul>
<p>如果你想要的是独自游玩的那份平静，Eufloria 仍然是更好的选择。<a href="/zh/tai-kong-ce-lue-you-xi/lei-si-galcon-de-you-xi">Galcon 对比</a>介绍的是同一家族里更快的一支。</p>

<h2>其他类似 Eufloria 的游戏</h2>
<ul>
<li><b>Galcon.</b> 在行星之间派出飞船的短对局，对手是 AI 或在线玩家，有 PC 和手机版。</li>
<li><b>Auralux.</b> 恒星产出单位，相遇时抵消，关卡很短，画面的平静感接近 Eufloria。</li>
<li><b>Mushroom Wars 2.</b> 在建筑之间派出单位，有战役和在线对战，有手机和 PC 版。</li>
<li><b>Swarm MMO.</b> 在浏览器里把探针派往行星之间，放在与其他玩家共享的持久星系上。</li>
</ul>

<h2>带着 Eufloria 的习惯上手</h2>
<p>比对抗 AI 时更早地扩张。你拿下的每颗行星只要守住就一直在产出，你出生点附近的无主行星谁先到就归谁。在边界的行星上留一些预备兵力，因为你受到的进攻是一名玩家看过你的驻军之后选择发起的。</p>
<p>在浏览器里<a href="${PLAY_PATH}">开始游戏</a>，不用安装，不用注册。</p>`,
      questionsHeading: "常见问题",
      faq: [
        {
          question: "有哪些类似 Eufloria 的游戏？",
          answer:
            "Galcon 和 Auralux 在短对局里用同样的派兵循环。Mushroom Wars 2 加入了战役和在线对战。Swarm MMO 把这个循环放在持久星系上，对手是其他玩家。",
        },
        {
          question: "Swarm MMO 像 Eufloria 吗？",
          answer:
            "核心循环一样：星体产出单位，你派单位去拿下更多星体。Swarm MMO 只有一种单位类型，地图是一个和其他玩家共享的持久星系，而不是战役里的一关。",
        },
        {
          question: "Swarm MMO 是单人游戏吗？",
          answer: "不是。每个对手都是另一名玩家，没有离线模式，也没有 AI 模式。",
        },
        {
          question: "它和 Eufloria 一样轻松吗？",
          answer:
            "有些地方确实慢，因为终局是以天计的，自动化可以在两次上线之间维持一个帝国。但不完全是同一种平静，因为你不在时邻居可能会拿走你的行星。",
        },
        {
          question: "什么取代了 Eufloria 里的树？",
          answer: `行星等级。升级一颗行星会提高它每分钟的产出，最高到 ${b.maxPlanetLevel} 级。`,
        },
      ],
      wikiLinks: ["getting-started", "planets", "automation", "suns"],
    },
    {
      page: "like-auralux",
      slug: "lei-si-auralux-de-you-xi",
      nav: "类似 Auralux 的游戏",
      title: "类似 Auralux 的游戏：5 款行星征服游戏" + SUFFIX,
      description:
        "5 款类似 Auralux 的游戏：Galcon、Eufloria、Mushroom Wars 2、State.io 和 Swarm MMO。",
      heading: "类似 Auralux 的游戏",
      lead: "与 Auralux 最接近的是 Galcon 和 Eufloria。Swarm MMO 用同样的单位对单位算法，放在一张永不重置的地图上。",
      body: `
<p>Auralux 把实时策略精简到了极致：恒星产出单位，单位停在恒星周围等你派遣，两种颜色相遇时一比一相互抵消。Swarm MMO 用的几乎是同一套算法，改变的是地图的大小和寿命。</p>

<h2>逐项对照</h2>
<table>
<thead><tr><th></th><th>Auralux</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>生产者</td><td>恒星，靠投喂单位升级</td><td>行星，用探针升级，最高到 ${b.maxPlanetLevel} 级</td></tr>
<tr><td>战斗</td><td>单位一比一抵消</td><td>探针相互抵消，受科技影响</td></tr>
<tr><td>地图</td><td>固定关卡</td><td>一个持久共享的星系</td></tr>
<tr><td>对手</td><td>大多数地图是 AI</td><td>其他玩家</td></tr>
<tr><td>时长</td><td>每关几分钟</td><td>没有赛季，但星系终会结束</td></tr>
<tr><td>进度</td><td>解锁关卡</td><td>账号上的能量、科技与威望</td></tr>
<tr><td>离线</td><td>游戏暂停</td><td>产出和自动化继续</td></tr>
</tbody>
</table>

<h2>持久化改变了什么</h2>
<p>Auralux 的一关奖励的是节奏：早早出手、拿下无主恒星，几分钟内胜负就定了。Swarm MMO 里的无主行星同样谁先到谁得，但它们被拿光之后什么都不会结束。行星没有容量上限，也不会衰减，所以存货是一项真实的资产，顶级行星只要你守着它，就会一直每分钟产出 ${b.maxPlanetLevel} 个探针。</p>
<p>平局算防守方赢，所以拿下一颗行星需要驻军数量加一，而且是按抵达时计算，不是出发时。从单颗行星拖动时，发送刻度盘会替你算出这个数字。</p>
<p>恒星在这里的运作方式不同。没有什么绕着它等命令：派往恒星的探针会按 ${b.superProbeCost} 比 1 折算成超级探针，你持有的恒星会产出能量用来买科技。</p>

<h2>Swarm MMO 没有的东西</h2>
<ul>
<li><b>没有关卡或解谜。</b>只有一张实时地图，没有设计好的场景。</li>
<li><b>没有 AI 对手。</b>每个对手都是真人。</li>
<li><b>没有短对局。</b>一次上线可以很短，但游戏本身要跑好几天。</li>
</ul>
<p>想要一款坐一趟公交就能打完的自足游戏，Auralux 和 <a href="/zh/tai-kong-ce-lue-you-xi/lei-si-galcon-de-you-xi">Galcon</a> 是更好的选择。</p>

<h2>其他类似 Auralux 的游戏</h2>
<ul>
<li><b>Galcon.</b> 在行星之间派出飞船的短对局，对手是 AI 或在线玩家，有 PC 和手机版。</li>
<li><b>Eufloria.</b> 在平静的单人战役里把幼苗派往小行星之间。</li>
<li><b>Mushroom Wars 2.</b> 在建筑之间派出单位，可以在线对战其他玩家。</li>
<li><b>State.io.</b> 同样的想法做成手机游戏，在短关卡里划动部队穿过领地，对手是机器人。</li>
<li><b>Swarm MMO.</b> 相遇即抵消的探针，在浏览器里，放在所有玩家共享的一个持久星系上。</li>
</ul>

<h2>带着 Auralux 的习惯上手</h2>
<p>像打一关那样迅速拿下无主目标，然后别再把手上的东西全花光。长线的功夫在升级上：${b.upgradeCostPerLevel} &times; 等级&sup2; 个探针买一级，也就是 2 级 ${b.upgradeToLevel2} 个、3 级 ${b.upgradeToLevel3} 个，该升级的是你打算守住的那些行星。</p>
<p>在浏览器里以访客身份<a href="${PLAY_PATH}">开始游戏</a>。</p>`,
      questionsHeading: "常见问题",
      faq: [
        {
          question: "有哪些类似 Auralux 的游戏？",
          answer:
            "Galcon 和 Eufloria 最接近，都是在短对局里把单位派往星体之间。Mushroom Wars 2 加入了在线对战，State.io 是这个想法的手机版。Swarm MMO 把它放在所有玩家共享的持久星系上。",
        },
        {
          question: "Swarm MMO 像 Auralux 吗？",
          answer:
            "战斗算法很接近：不同阵营的单位相互抵消，剩下更多的一方拿下目标。地图是一个和其他玩家共享的持久星系，而不是对抗 AI 的固定关卡。",
        },
        {
          question: "能离线玩 Swarm MMO 吗？",
          answer: "不能。每颗行星都在一张共享的服务器地图上，需要联网。但你断线时行星照样在产出。",
        },
        {
          question: "Swarm MMO 是实时多人游戏吗？",
          answer:
            "是的。一个星系里的所有玩家同时行动，防守方可以在飞向自己行星的蜂群还在路上时增援它。",
        },
        {
          question: "一局 Swarm MMO 要玩多久？",
          answer: `没有对局这回事。一个星系会持续到有人坍缩它的黑洞，或者从第 ${b.instabilityDays} 天起失稳为止，而你的账号会带着进度进入下一个星系。`,
        },
      ],
      wikiLinks: ["attacking", "planets", "suns", "energy-and-tech"],
    },
    {
      page: "like-state-io",
      slug: "lei-si-state-io-de-you-xi",
      nav: "类似 State.io 的游戏",
      title: "类似 State.io 的游戏：对战真人，浏览器即玩" + SUFFIX,
      description:
        "4 款类似 State.io 的游戏：Galcon、Mushroom Wars 2、Auralux 和对战真人的 Swarm MMO。",
      heading: "类似 State.io 的游戏",
      lead: "与 State.io 最接近、又有在线对手的是 Galcon 和 Mushroom Wars 2。Swarm MMO 用同样的拖动对战真人，地图会记住一切。",
      body: `
<p>State.io 和同类的手机征服游戏都建立在一个手势上：从你占有的地盘划向你想要的那块，部队开过去交战。每一关都是一张对抗电脑玩家的地图，一两分钟就打完。Swarm MMO 把同样的手势用在行星上，对手换成真人，地图也不会重置。</p>

<h2>逐项对照</h2>
<table>
<thead><tr><th></th><th>State.io</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>核心命令</td><td>在地盘之间划动</td><td>在行星之间拖动</td></tr>
<tr><td>对手</td><td>电脑</td><td>其他玩家</td></tr>
<tr><td>时长</td><td>每关一两分钟</td><td>没有赛季，但星系终会结束</td></tr>
<tr><td>地图</td><td>每关一张新地图</td><td>一个持久共享的星系</td></tr>
<tr><td>升级</td><td>在关卡之间购买</td><td>地图上的行星等级，账号上的科技</td></tr>
<tr><td>离线</td><td>什么都不会发生</td><td>产出和自动化继续</td></tr>
<tr><td>平台</td><td>手机应用</td><td>任何浏览器，手机或桌面</td></tr>
</tbody>
</table>

<h2>真实对手改变了什么</h2>
<p>电脑按套路进攻。真人会趁你看别处时，攻击你留得单薄的那颗行星，而且会记住是谁对他这么做的。Swarm MMO 里大部分的技巧在于读懂周围颜色的动向，并把驻军留在真正会被考验的地方。</p>
<p>地图也会记住你做过的事。你拿下的行星在被夺回之前一直是你的，按等级每分钟产出探针，花 ${b.upgradeCostPerLevel} &times; 等级&sup2; 个探针就能升级，最高到 ${b.maxPlanetLevel} 级。没有什么可以重玩：下一次上线就从上一次留下的地图状态继续。</p>

<h2>Swarm MMO 没有的东西</h2>
<ul>
<li><b>没有关卡或星级评价。</b>只有一张实时地图。</li>
<li><b>没有电脑可以练手。</b>无主行星有驻军，但每个对手都是真人。</li>
<li><b>没有离线模式。</b>地图存在服务器上，需要联网。</li>
<li><b>没有两分钟就打完的对局。</b>一次上线可以那么短，但游戏本身要持续好几天。</li>
</ul>

<h2>其他类似 State.io 的游戏</h2>
<ul>
<li><b>Galcon.</b> 在行星之间拖动的原版，短对局，对手是 AI 或在线玩家，有 PC 和手机版。</li>
<li><b>Mushroom Wars 2.</b> 在建筑之间派出单位，有战役和在线对战，有手机和 PC 版。</li>
<li><b>Auralux.</b> 恒星产出单位，相遇时抵消，关卡很短，多数对战 AI。</li>
<li><b>Swarm MMO.</b> 在手机或桌面浏览器里用同样的拖动，对战同一个持久星系上的其他玩家。</li>
</ul>

<h2>带着 State.io 的习惯上手</h2>
<p>划动的手势可以直接带过来。有两点不同。你不需要拿下整张地图才算有进展，因为每颗行星只要守着就一直在产出。而进攻后留空的行星是给邻近玩家的邀请，所以派出一部分驻军而不是全部。</p>
<p>在同一部手机的浏览器里以访客身份<a href="${PLAY_PATH}">开始游戏</a>。</p>`,
      questionsHeading: "常见问题",
      faq: [
        {
          question: "有哪些类似 State.io 的游戏？",
          answer:
            "Galcon 是在行星之间拖动的原版，Mushroom Wars 2 想法相同，并有在线对战。Auralux 保留了短关卡。Swarm MMO 在浏览器里用拖动对战真人，地图不会重置。",
        },
        {
          question: "Swarm MMO 像 State.io 吗？",
          answer:
            "手势一样：从你占有的东西拖向你想要的东西，你的单位就会过去交战。对手是真人，地图是一个持久星系，而不是一连串关卡。",
        },
        {
          question: "有 Swarm MMO 的应用吗？",
          answer:
            "应用商店里没有可下载的东西。它在手机浏览器里运行，添加到主屏幕后会以渐进式网页应用的形式安装。",
        },
        {
          question: "能对战电脑玩 Swarm MMO 吗？",
          answer: "不能。无主行星有驻军需要打下来，但除了其他玩家没有什么会主动对抗你。",
        },
        {
          question: "Swarm MMO 氪金变强吗？",
          answer:
            "不会。点数买的是外观、表情、颜色和指挥中心面板，从不购买探针或战斗力，任务和陨石还会免费发放点数。",
        },
      ],
      wikiLinks: ["getting-started", "attacking", "controls", "planets"],
    },
    {
      page: "idle",
      slug: "gua-ji-tai-kong-you-xi",
      nav: "挂机太空游戏",
      title: "类似 Swarm Simulator 的太空挂机游戏" + SUFFIX,
      description:
        "Swarm MMO 离线也产出探针，能自动化，并通过星系坍缩重置。另有四款挂机游戏，从 Swarm Simulator 到 Paperclips。",
      heading: "挂机与放置类太空游戏",
      lead: "Swarm MMO 是有其他玩家参与的挂机游戏。Swarm Simulator 和 Universal Paperclips 是最接近的单人游戏。",
      body: `
<p>Swarm MMO 具备构成一款放置游戏的三个部件：一条会增长的产率、一套省掉点击的自动化，以及一次能回本的重置。它还有别的玩家，而他们能把这条产率产出的东西拿走。如果最后这一点让你无法接受，那这游戏不适合你，本页剩下的内容也改不了这一点。</p>

<h2>产率</h2>
<p>你名下的每颗行星每分钟按自己的等级产出探针：1 级产 1 个，${b.maxPlanetLevel} 级产 ${b.maxPlanetLevel} 个。一级要 100 &times; 等级&sup2; 个探针，也就是 2 级 ${b.upgradeToLevel2} 个、3 级 ${b.upgradeToLevel3} 个、4 级 ${b.upgradeToLevel4} 个。没有容量上限，也没有衰减，所以除非你花掉它或丢了行星，那堆存货只会往上走。</p>
<p>增长同时来自两处：更多行星，以及手上这些行星更高的等级。恒星带来第三处，产出的能量用来买科技，最高到 ${b.maxTechLevel} 级，升满一条要 ${b.techRunTotal} 点能量。</p>

<h2>自动化</h2>
<p>过了最初几分钟，点击就是可选的了。行星可以设成一攒够就自己升级，并在你选定的 ${b.thresholdMin} 到 ${b.thresholdMax} 之间的阈值把探针发往最近的友方恒星，或者发往你在地图上选定的目标。恒星在上一档做同样的事，把超级探针喂给自己星系的黑洞。</p>
<p>指挥中心能用一个操作把上述某项设置铺满整个帝国，每批最多 ${b.commandBatchSize} 颗行星，这就是经营五十颗行星和经营五百颗行星之间的差别。它是 ${b.commandCentreCredits} 点数管 ${b.commandCentreDays} 天，或 ${b.commandCentreDayCredits} 点数管 1 天。</p>

<h2>转生层</h2>
<p>坍缩就是那次重置。持有一个星系里的每颗恒星，夺下核心的黑洞，在上面囤够 ${b.collapseThreshold} 个巨型探针再坍缩它。星系被摧毁，包括你在里面的行星，而此后你名下的每颗恒星永久产出更多能量。威望、能量、科技等级、点数和外观都存在账号上，能挺过每一次坍缩。</p>
<p>让一次坍缩成为工程而不是采购的，是那条折算链：探针在恒星处按 ${b.superProbeCost} 比 1 变成超级探针，超级探针在黑洞处按 ${b.megaProbeCost} 比 1 变成巨型探针，不足一个整单位的到达时等于零。跨越星系边界要损失蜂群的一部分，比例只取决于目标星系的年龄，也随之抬高两个下限：出生星系在头 ${b.gracePeriodDays} 天内完全封闭，这就是在其中出生的玩家在外部任何人能够触及他们之前所拥有的时间；此后过境费每天下降 ${b.borderTollDecayPctPerDay}%，到第 ${b.borderTollOpenDays} 天降到 0%。总有一个星系完全没有边界，永远有能以全部兵力进攻的目标。</p>

<h2>它不再是挂机游戏的地方</h2>
<ul>
<li><b>你的产率是有人争的。</b>行星会在你离线时被拿走。自动化能防守和扩张，但保证不了什么。</li>
<li><b>重置需要一整个星系。</b>坍缩卡在持有里面的每颗恒星上，所以威望是一次征服，而不是干等就能跨过的门槛。</li>
<li><b>数字一直很小。</b>产出对等级是线性的，没有指数级的膨胀可看，所以如果吸引你的是看着计数器爬到 1e30，那这不是。</li>
</ul>
<p>它和这个品类共通的地方在于：离开的时间不算白费，而大到烦人的帝国正是可以自动化的帝国。</p>

<h2>其他挂机与放置类游戏</h2>
<ul>
<li><b>Swarm Simulator.</b> 免费的浏览器挂机游戏，一只幼虫一只幼虫地养大虫群，以飞升作为重置。</li>
<li><b>Universal Paperclips.</b> 免费的浏览器放置游戏，从回形针开始，以探针扩散到太空结束。</li>
<li><b>Cookie Clicker.</b> 最知名的放置游戏，有浏览器版和 Steam 版，以天堂筹码作为转生层。</li>
<li><b>Antimatter Dimensions.</b> 一层接一层的重置，有浏览器、Steam 和手机版。</li>
</ul>
<p>这四款都是单人游戏。在浏览器里<a href="${PLAY_PATH}">开始玩</a> Swarm MMO，不用安装，不用注册。</p>`,
      questionsHeading: "常见问题",
      faq: [
        {
          question: "还有哪些挂机太空游戏？",
          answer:
            "Universal Paperclips 以探针扩散到太空结束，Swarm Simulator 在浏览器里养大虫群。Cookie Clicker 和 Antimatter Dimensions 是最知名的放置游戏。它们都是单人游戏，只有 Swarm MMO 有其他玩家。",
        },
        {
          question: "Swarm MMO 算挂机游戏吗？",
          answer:
            "算一半。你离线时产出和自动化继续运转，一个帝国基本可以放手经营，但它是玩家对玩家的，所以你留着跑的东西可能在你不在时被拿走。",
        },
        {
          question: "Swarm MMO 有转生吗？",
          answer: `有。坍缩一个星系的黑洞会摧毁那个星系，包括你自己的家当，并永久提高你名下每颗恒星的能量产出。它需要星系里的每颗恒星，以及黑洞上的 ${b.collapseThreshold} 个巨型探针。`,
        },
        {
          question: "有多少能自动化？",
          answer: `行星升级，以及以 ${b.thresholdMin} 到 ${b.thresholdMax} 之间的阈值把探针发往最近的友方恒星或选定目标。恒星可以用同样的方式喂自己的黑洞。拿下无人占有的东西需要手动指定目标，或者交给<a href="/zh/wiki/command-center">指挥中心</a>，它能用一个操作让整个帝国指向各自最近的无主邻居。保存的指挥中心查询也可以定时运行。`,
        },
        {
          question: "不玩了会丢进度吗？",
          answer:
            "行星可能丢，但账号上的东西不会。威望、能量、科技等级、点数和外观都保留，你不在时产出也继续。",
        },
      ],
      wikiLinks: ["automation", "command-center", "prestige", "planets"],
    },
    {
      page: "like-universal-paperclips",
      slug: "lei-si-universal-paperclips-de-you-xi",
      nav: "类似 Universal Paperclips 的游戏",
      title: "类似 Universal Paperclips 的游戏：5 款放置游戏" + SUFFIX,
      description:
        "5 款类似 Universal Paperclips 的游戏：Swarm Simulator、A Dark Room、Cookie Clicker 等。",
      heading: "类似 Universal Paperclips 的游戏",
      lead: "与 Universal Paperclips 最接近的是 A Dark Room 和 Swarm Simulator。Swarm MMO 从它的探针阶段开始，路上还有其他玩家的蜂群。",
      body: `
<p>Universal Paperclips 从一个能造出一个回形针的按钮开始，到自我复制的探针把宇宙转化完毕结束。它的最后一幕是大家记住的部分：探针数量自己往上涨，宇宙里的物质慢慢变成更多的探针。Swarm MMO 大致从那一幕开始：行星产出探针，探针拿下更多行星，还多了其他所有人在同一张地图上做同样的事。</p>

<h2>逐项对照</h2>
<table>
<thead><tr><th></th><th>Universal Paperclips</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>玩家</td><td>单人</td><td>多人，一个共享星系</td></tr>
<tr><td>增长</td><td>指数级，数字会变得巨大</td><td>对行星等级线性，最高到 ${b.maxPlanetLevel} 级</td></tr>
<tr><td>探针</td><td>自我复制，用信任值提升属性</td><td>由行星产出；科技会改变它们的数值</td></tr>
<tr><td>对抗</td><td>游戏后期出现的漂流者</td><td>从一开始就是其他玩家</td></tr>
<tr><td>自动化</td><td>通过项目解锁</td><td>行星与恒星自动化，以及指挥中心</td></tr>
<tr><td>结局</td><td>玩上几个小时后一个固定结局</td><td>坍缩一个星系的黑洞，然后继续</td></tr>
<tr><td>价格</td><td>浏览器里免费</td><td>浏览器里免费</td></tr>
</tbody>
</table>

<h2>放置增长的部分</h2>
<p>你名下的每颗行星每分钟按等级产出探针。升一级要 ${b.upgradeCostPerLevel} &times; 等级&sup2; 个探针，也就是 2 级 ${b.upgradeToLevel2} 个、3 级 ${b.upgradeToLevel3} 个、4 级 ${b.upgradeToLevel4} 个，更多行星和更高等级会相互放大。恒星带来第二种货币：它们产出能量，能量买科技，最高到 ${b.maxTechLevel} 级，升满一条要 ${b.techRunTotal} 点能量。</p>
<p>自动化省掉了点击，就像 Paperclips 里的项目那样。行星可以在攒够时自动升级，并在 ${b.thresholdMin} 到 ${b.thresholdMax} 之间的阈值把探针发出去，<a href="/zh/wiki/command-center">指挥中心</a>能一次性把一项设置应用到整个帝国。</p>

<h2>它和 Paperclips 不一样的地方</h2>
<ul>
<li><b>数字一直很小。</b>产出对等级是线性的，没有哪个计数器需要用科学记数法。</li>
<li><b>物质会反击。</b>你周围的每颗行星要么属于某人，要么有无主驻军守着，玩家还能把你拿走的东西夺回去。</li>
<li><b>没有剧情。</b>没有叙事阶段，也没有结局文本。</li>
<li><b>No Swarm Computing.</b> 在 Paperclips 里，无人机蜂群可以转成额外的算力。这里的蜂群只负责移动和战斗。</li>
</ul>

<h2>重置</h2>
<p>坍缩一个星系就是这里的转生层。持有里面的每颗恒星，夺下黑洞，在上面囤够 ${b.collapseThreshold} 个巨型探针，然后坍缩它。星系连同你在里面的行星一起被摧毁，此后你名下的每颗恒星永久产出更多能量。探针在恒星处按 ${b.superProbeCost} 比 1 变成超级探针，超级探针在黑洞处按 ${b.megaProbeCost} 比 1 变成巨型探针，所以每个巨型探针相当于 ${b.probesPerMegaprobe} 个探针。</p>
<h2>其他类似 Universal Paperclips 的游戏</h2>
<ul>
<li><b>A Dark Room.</b> 免费的浏览器游戏，从一个按钮开始不断展开，故事通过界面讲述。</li>
<li><b>Swarm Simulator.</b> 免费的浏览器挂机游戏，养大一群昆虫，以飞升作为重置。</li>
<li><b>Cookie Clicker.</b> 最知名的放置游戏，有浏览器版和 Steam 版。</li>
<li><b>Antimatter Dimensions.</b> 建立在一层接一层重置上的放置游戏，有浏览器、Steam 和手机版。</li>
<li><b>Swarm MMO.</b> 探针在浏览器里扩散到整个星系，与其他玩家共享。</li>
</ul>

<p><a href="/zh/tai-kong-ce-lue-you-xi/gua-ji-tai-kong-you-xi">挂机游戏页面</a>更深入地讲了自动化和转生的部分。在浏览器里<a href="${PLAY_PATH}">开始游戏</a>，不用注册。</p>`,
      questionsHeading: "常见问题",
      faq: [
        {
          question: "有哪些类似 Universal Paperclips 的游戏？",
          answer:
            "A Dark Room 同样从一个按钮展开，Swarm Simulator 在浏览器里养大虫群。Cookie Clicker 和 Antimatter Dimensions 是经典的放置游戏。Swarm MMO 是多人版本，探针蜂群争夺同一个星系。",
        },
        {
          question: "Swarm MMO 像 Universal Paperclips 吗？",
          answer:
            "共通的是后期玩法：探针在太空中扩散，数字不用你管也会自己涨。区别是它是多人游戏，数字一直很小，也没有剧情。",
        },
        {
          question: "Swarm MMO 能挂机玩吗？",
          answer:
            "大体上可以。你离线时行星照常产出，自动化能自己升级并派出探针。但其他玩家仍然能拿走你留着运转的东西。",
        },
        {
          question: "Swarm MMO 有结局吗？",
          answer:
            "每个星系都有：坍缩它的黑洞会结束这个星系，并带来一份永久加成。游戏在其他星系里照常继续，你的威望、科技和点数会一起带走。",
        },
        {
          question: "Swarm MMO 要花多少钱？",
          answer: "不花钱。点数是有的，但买的是外观和一个界面面板，从不购买产量。",
        },
      ],
      wikiLinks: ["automation", "command-center", "prestige", "black-holes"],
    },
  ];
}
