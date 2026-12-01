// 简体中文目录。
//
// 类型为 `Catalog`，缺少或多出的键都会在编译时报错。en.ts 中的英文版本是模式；这里只有语言。
//
// 中文没有单复数变化，所以名词条目直接返回一个词，不接收 Fmt 或数量。目录类型允许条目声明
// 比调用时更少的参数，i18n.test.ts 里有一条测试专门记录了这一点。
//
// 数字按 zh-Hans 格式化，千位用逗号分隔（1,000）；见 locale.ts 中的 BCP47。
//
// 与 en.ts 一样：不引入 React，不访问 window。client/server.ts 会在 Node 中加载本文件来
// 生成推送通知。
import { MAX_LEVEL } from "../constants.js";
import type { Fmt } from "./format.js";
import type { Catalog } from "./types.js";

export const zh: Catalog = {
  // ── 名词 ───────────────────────────────────────────────────────────────────────
  // 中文名词不随数量变化，因此这些条目忽略数量。
  "noun.planet": () => "行星",
  "noun.sun": () => "恒星",
  "noun.blackhole": () => "黑洞",
  "noun.base": () => "基地",
  "noun.comet": () => "陨石",
  "noun.probe": () => "探针",
  "noun.superProbe": () => "超级探针",
  "noun.megaprobe": () => "巨型探针",
  "noun.credit": () => "点数",
  "noun.member": () => "成员",

  // ── 圆钮边缘的标签 ─────────────────────────────────────────────────────────────
  // 有宽度上限：标签沿圆钮下缘弯曲排列，既不换行也不裁切。一个汉字约占两个拉丁字符宽，
  // 所以这里都用两个字。i18n.test.ts 按显示宽度检查每种语言。
  "rim.help": "帮助",
  "rim.focus": "定位",
  "rim.ranks": "排行",
  "rim.clan": "战团",
  "rim.tech": "科技",
  "rim.command": "指挥",
  "rim.skins": "外观",
  "rim.logs": "日志",
  "rim.chat": "聊天",
  "rim.account": "账户",

  // ── 同一批按钮的提示 ───────────────────────────────────────────────────────────
  "topbar.help": "玩法说明",
  "topbar.focus": "定位",
  "topbar.ranks": "排行榜",
  "topbar.clan": "战团",
  "topbar.tech": "科技升级",
  "topbar.command": "指挥中心",
  "topbar.skins": "个性化",
  "topbar.logs": "日志",
  "topbar.chat": "聊天",
  "topbar.account": "账户",

  // ── 面板标题 ───────────────────────────────────────────────────────────────────
  "panel.logs": "日志",
  "panel.chat": "聊天",
  "logs.empty": "暂无日志",
  "logs.push": "推送通知",
  "logs.subscriptions": "订阅设置",
  "logs.group.planets": "行星",
  "logs.group.suns": "恒星",
  "logs.group.blackHoles": "黑洞",
  "logs.group.clan": "战团",
  "logs.group.other": "其他",

  // ── 定位面板 ───────────────────────────────────────────────────────────────────
  "panel.focus": "定位",
  "focus.quickFocus": "快速定位",
  "focus.section.bodies": "我的天体",
  "focus.section.movements": "探针动向",
  "focus.bodies.empty": "暂无天体",
  "focus.movements.empty": "暂无飞行中的探针",
  "focus.col.eta": "到达",
  "focus.movement.attack": "攻击",
  "focus.movement.move": "移动",
  "focus.movement.support": "增援",
  "focus.movement.incomingSupport": "友军增援",
  "focus.movement.incomingAttack": "敌方来袭",
  "focus.tab.comet": "陨石",

  // ── 指挥中心 ───────────────────────────────────────────────────────────────────
  "cc.subject.planet": "行星",
  "cc.subject.sun": "恒星",
  "cc.subject.blackhole": "黑洞",
  "cc.subject.base": "基地",

  "cc.filter.probes_gt.planet": "探针 >",
  "cc.filter.probes_gt.sun": "超级探针 >",
  "cc.filter.probes_gt.blackhole": "巨型探针 >",
  "cc.filter.probes_gt.base": "超级探针 >",
  "cc.filter.probes_gt.operand0": "多于",
  "cc.filter.probes_lt.planet": "探针 <",
  "cc.filter.probes_lt.sun": "超级探针 <",
  "cc.filter.probes_lt.blackhole": "巨型探针 <",
  "cc.filter.probes_lt.base": "超级探针 <",
  "cc.filter.probes_lt.operand0": "少于",
  "cc.filter.in_galaxy": "位于星系",
  "cc.filter.in_galaxy.operand0": "星系",
  "cc.filter.within_radius": "距某点一定距离内",
  "cc.filter.within_radius.operand0": "中心 x",
  "cc.filter.within_radius.operand1": "中心 y",
  "cc.filter.within_radius.operand2": "距离",
  "cc.filter.within_radius.unit2": "格",
  "cc.filter.level_gt": "等级 >",
  "cc.filter.level_gt.operand0": "高于",
  "cc.filter.level_lt": "等级 <",
  "cc.filter.level_lt.operand0": "低于",
  "cc.filter.level_eq": "等级 =",
  "cc.filter.level_eq.operand0": "正好",
  "cc.filter.max_level": (_f: Fmt) => `已达最高等级（${MAX_LEVEL}）`,
  "cc.filter.not_max_level": "未达最高等级",
  "cc.filter.can_upgrade": "升级费用足够",
  "cc.filter.has_upgrade_auto": "已设自动升级",
  "cc.filter.no_upgrade_auto": "未设自动升级",
  "cc.filter.has_attack_auto.planet": "已设探针自动化",
  "cc.filter.has_attack_auto.sun": "已设超级探针自动化",
  "cc.filter.no_attack_auto.planet": "未设探针自动化",
  "cc.filter.no_attack_auto.sun": "未设超级探针自动化",
  "cc.filter.auto_targets_same_tier.planet": "自动化指向行星",
  "cc.filter.auto_targets_same_tier.sun": "自动化指向恒星",
  "cc.filter.auto_targets_upper_tier.planet": "自动化指向恒星",
  "cc.filter.auto_targets_upper_tier.sun": "自动化指向黑洞",
  "cc.filter.auto_threshold_gt": "自动化阈值 >",
  "cc.filter.auto_threshold_gt.operand0": "高于",
  "cc.filter.auto_threshold_lt": "自动化阈值 <",
  "cc.filter.auto_threshold_lt.operand0": "低于",
  "cc.filter.no_automation": "闲置（完全没有自动化）",
  "cc.filter.near_friendly_sun": "在友方恒星或基地半径内",
  "cc.filter.not_near_friendly_sun": "在友方恒星或基地半径外",
  "cc.filter.under_attack": "正遭受攻击",
  "cc.filter.planets_in_radius_gt": "半径内你的行星 >",
  "cc.filter.planets_in_radius_gt.operand0": "多于",
  "cc.filter.owner_mine": "你的",
  "cc.filter.owner_neutral": "无主",
  "cc.filter.owner_hostile": "被他人占据",
  "cc.filter.collapse_ready": "可以坍缩",
  "cc.filter.sun_control_gte": "你的恒星控制率 ≥",
  "cc.filter.sun_control_gte.operand0": "至少",
  "cc.filter.sun_control_gte.unit0": "%",

  "cc.action.set_upgrade_auto": "开启自动升级",
  "cc.action.clear_upgrade_auto": "关闭自动升级",
  "cc.action.upgrade_once": "升一级",
  "cc.action.upgrade_max": "在负担范围内尽量升级",
  "cc.action.upgrade_base_once": "升一级",
  "cc.action.upgrade_base_max": "在负担范围内尽量升级",
  "cc.action.clear_attack_auto": "清除探针自动化",
  "cc.action.relay_nearest_sun": "自动发往最近的友方恒星",
  "cc.action.relay_nearest_sun.operand": "阈值",
  "cc.action.relay_picked_target": "自动发往选定目标",
  "cc.action.relay_picked_target.operand": "阈值",
  "cc.action.send_nearest_sun": "向最近的友方恒星发送探针",
  "cc.action.send_nearest_sun.operand": "比例",
  "cc.action.send_nearest_sun.unit": "%",
  "cc.action.send_picked_target": "向选定目标发送探针",
  "cc.action.send_picked_target.operand": "比例",
  "cc.action.send_picked_target.unit": "%",
  "cc.action.send_nearest_neutral_planet": "向最近的无主行星发送探针",
  "cc.action.send_nearest_neutral_planet.operand": "比例",
  "cc.action.send_nearest_neutral_planet.unit": "%",
  "cc.action.send_nearest_neutral_sun": "向最近的无主恒星发送探针",
  "cc.action.send_nearest_neutral_sun.operand": "比例",
  "cc.action.send_nearest_neutral_sun.unit": "%",
  "cc.action.send_nearest_player_planet": "向所选玩家最近的行星发送探针",
  "cc.action.send_nearest_player_planet.operand": "比例",
  "cc.action.send_nearest_player_planet.unit": "%",
  "cc.action.relay_black_hole": "自动发往本星系黑洞",
  "cc.action.relay_black_hole.operand": "阈值",
  "cc.action.relay_picked_sun": "自动发往选定恒星",
  "cc.action.relay_picked_sun.operand": "阈值",
  "cc.action.clear_relay": "清除超级探针自动化",
  "cc.action.send_black_hole": "向本星系黑洞发送超级探针",
  "cc.action.send_black_hole.operand": "比例",
  "cc.action.send_black_hole.unit": "%",
  "cc.action.send_picked_sun": "向选定恒星发送超级探针",
  "cc.action.send_picked_sun.operand": "比例",
  "cc.action.send_picked_sun.unit": "%",
  "cc.action.send_nearest_neutral_sun_from_sun": "向最近的无主恒星发送超级探针",
  "cc.action.send_nearest_neutral_sun_from_sun.operand": "比例",
  "cc.action.send_nearest_neutral_sun_from_sun.unit": "%",
  "cc.action.select_on_map": "在地图上选中",
  "cc.targetPlayer.label": "目标玩家",
  "cc.targetPlayer.placeholder": "选择玩家",

  "cc.error.tooManyFilters": (f: Fmt, max: string) => `最多 ${f.n(+max)} 个筛选条件。`,
  "cc.error.unknownFilter": "未知的筛选条件。",
  "cc.error.filterWrongSubject": "有筛选条件不适用于当前对象。",
  "cc.error.filterMissingValue": "有筛选条件缺少数值。",
  "cc.error.filterNeedsNumber": (_f: Fmt, label: string) => `${label} 需要填一个数字。`,
  "cc.error.operandRange": (f: Fmt, label: string, min: string, max: string) =>
    `${label} 必须在 ${f.n(+min)} 到 ${f.n(+max)} 之间。`,
  "cc.error.duplicateFilter": "这个筛选条件已经在列表里了。",
  "cc.error.contradictoryFilters": "这两个筛选条件互相矛盾。",
  "cc.error.requiresFilter": (_f: Fmt, label: string) => `请先添加"${label}"。`,
  "cc.error.emptyRange": "没有任何天体落在这个区间内。",
  "cc.error.unknownAction": "未知的操作。",
  "cc.error.actionWrongSubject": "该操作不适用于当前对象。",
  "cc.error.pickSun": "请在地图上选一颗恒星。",
  "cc.error.pickPlayer": "请选择一名玩家。",
  "cc.error.pickTarget": "请在地图上选一个目标。",

  "cc.section.filter": "筛选",
  "cc.section.action": "操作",
  "cc.selectOnMap": "天体",
  "cc.viewCentre": "视野中心",
  "cc.readout.point": (f: Fmt, x: string, y: string) => `以 ${f.n(+x)}, ${f.n(+y)} 为中心`,
  "cc.readout.galaxy": (f: Fmt, id: string) => `星系 #${f.n(+id)}`,
  "cc.galaxyInView": "视野内的星系",
  "cc.checkingWithServer": "正在向服务器查询…",
  "cc.pickOneBody": "请先在地图上恰好选中一颗行星或恒星。",
  "cc.verifyToRent": "验证邮箱后即可租用指挥中心。",
  "cc.chooseFilter": "选择筛选条件",
  "cc.removeFilter": (_f: Fmt, label: string) => `移除${label}`,
  "cc.noFilters": (_f: Fmt, subject: string) => `没有筛选条件：你全部的${subject}。`,
  "cc.selectedOnMap": (f: Fmt, n: string, subject: string) =>
    `已在地图上选中 ${f.n(+n)} 个${subject}。`,
  "cc.running": (f: Fmt, action: string, n: string, subject: string) =>
    `正在对 ${f.n(+n)} 个${subject}执行"${action}"。`,
  "cc.confirmDetail": (f: Fmt, action: string, changed: string, matched: string, subject: string) =>
    `${action}：匹配的 ${f.n(+matched)} 个${subject}中，有 ${f.n(+changed)} 个会发生变化。`,

  // CPU：一条指令消耗的资源池，以及"应用"为何不可用。
  "cc.cpu.label": "CPU",
  "cc.cpu.pool": (f: Fmt, cpu: number, max: number) => `${f.n(cpu)} / ${f.n(max)}`,
  "cc.cpu.rate": (f: Fmt, perMin: number) => `+${f.n(perMin)}/分钟`,
  "cc.cpu.cost": (f: Fmt, each: number, n: number, noun: string, total: number) =>
    `每个 ${f.n(each)} CPU · ${f.n(n)} 个${noun} · 共 ${f.n(total)} CPU`,
  "cc.cpu.short": (f: Fmt, needed: number, have: number) =>
    `CPU 不足：需要 ${f.n(needed)}，可用 ${f.n(have)}。`,
  "cc.cpu.ready": (f: Fmt, minutes: number) => `${f.n(minutes)} 分钟后可用。`,
  "cc.cpu.narrow": "满池也不够，请缩小筛选范围或允许部分执行。",
  "cc.cpu.partial": (f: Fmt, fit: number, total: number, noun: string, needed: number, have: number) =>
    `将对 ${f.n(total)} 个${noun}中的 ${f.n(fit)} 个执行：需要 ${f.n(needed)} CPU，可用 ${f.n(have)}。`,
  "cc.allowPartial": "允许部分执行",
  "cc.rentToApply": "租用指挥中心后才能应用指令。",
  "cc.boost.active": (f: Fmt, mult: number, ms: number) => `恢复 x${f.n(mult)}，剩余 ${f.duration(ms)}`,
  "cc.boost.buy": (f: Fmt, mult: number, hours: number, credits: number) =>
    `${f.n(hours)} 小时恢复 x${f.n(mult)} · ${f.n(credits)} 点数`,
  "cc.boost.extend": (f: Fmt, hours: number, credits: number) => `延长 ${f.n(hours)} 小时 · ${f.n(credits)} 点数`,
  "cc.boost.buyDetail": (f: Fmt, mult: number, hours: number, credits: number) =>
    `${f.n(credits)} 点数换取 ${f.n(hours)} 小时 x${f.n(mult)} 的 CPU 恢复速度。池的大小不变。`,
  "cc.boost.extendDetail": (f: Fmt, hours: number, credits: number) =>
    `${f.n(credits)} 点数为当前加速增加 ${f.n(hours)} 小时。`,

  // 已保存的查询。
  "cc.preset.section": "预设",
  "cc.preset.name": "预设名称",
  "cc.preset.save": "保存",
  "cc.preset.saved": (_f: Fmt, name: string) => `已保存为「${name}」。`,
  "cc.preset.saveFailed": (_f: Fmt, name: string) => `无法保存「${name}」。`,
  "cc.preset.delete": (_f: Fmt, name: string) => `删除 ${name}`,
  "cc.preset.full": (f: Fmt, max: number) =>
    `已保存 ${f.n(max)} 个预设。删除一个，或覆盖已有的名称。`,
  "cc.preset.every": (f: Fmt, minutes: number) => `每 ${f.n(minutes)} 分钟`,
  "cc.preset.nextRun": (f: Fmt, ms: number) => `下次在 ${f.duration(ms)} 后`,
  "cc.preset.minutesUnit": "分钟",
  "cc.preset.schedule": "定时",
  "cc.preset.scheduleFor": (_f: Fmt, name: string) => `为 ${name} 设置定时`,
  "cc.preset.scheduleMinutes": (_f: Fmt, name: string) => `${name} 每次运行之间的分钟数`,
  "cc.preset.stop": "停止",
  "cc.preset.stopFor": (_f: Fmt, name: string) => `停止 ${name} 的定时`,
  "cc.preset.scheduleFailed": (_f: Fmt, name: string) => `无法为「${name}」设置定时。`,
  "cc.preset.status.ran": (f: Fmt, changed: number, at: number) =>
    `上次运行 ${f.ago(at)}：${f.n(changed)} 个已更改。`,
  "cc.preset.status.partial": (f: Fmt, changed: number, at: number) =>
    `上次运行 ${f.ago(at)}：${f.n(changed)} 个已更改，CPU 用尽后停止。下次运行从停下处继续。`,
  "cc.preset.partialMarker": "部分",
  "cc.preset.status.noCpu": (f: Fmt, at: number) => `上次运行 ${f.ago(at)}：已跳过，CPU 不足。`,
  "cc.preset.status.rentLapsed": (f: Fmt, at: number) =>
    `上次运行 ${f.ago(at)}：已跳过，订阅已到期。续订后会继续运行。`,
  "cc.preset.status.busy": (f: Fmt, at: number) =>
    `上次运行 ${f.ago(at)}：已跳过，上一次运行尚未结束。`,
  "cc.preset.status.invalid": (f: Fmt, at: number) =>
    `定时已停止 ${f.ago(at)}：此查询已无法运行。`,

  // 匹配列表，以及地图上所选目标旁的读数。
  "cc.matchesCount": (f: Fmt, total: number) => `匹配（${f.n(total)} 个）`,
  "cc.col.id": "编号",
  "cc.col.level": "等级",
  "cc.col.probes": "驻军",
  "cc.sortBy": (_f: Fmt, column: string) => `按${column}排序`,
  "cc.noTarget": "无目标",
  "cc.targetPlanet": (f: Fmt, id: number) => `行星 #${f.n(id)}`,
  "cc.targetSun": (f: Fmt, id: number) => `恒星 #${f.n(id)}`,

  // ── 面板 ───────────────────────────────────────────────────────────────────────
  "panel.leaderboard": "排行榜",
  "panel.player": "玩家",
  "panel.tech": "科技升级",
  "ranks.tabPlayers": "玩家",
  "ranks.tabClans": "战团",
  "ranks.player": "玩家",
  "ranks.clan": "战团",
  "ranks.energy": "能量",
  "ranks.members": "成员",
  "ranks.noPlayers": "暂无玩家",
  "ranks.noClans": "暂无战团",
  "player.guest": "访客",

  "chat.joinClanToUse": "加入战团后才能使用战团聊天",
  "chat.empty": "暂无消息",
  "chat.placeholderClan": "发给战团…",
  "chat.placeholderGlobal": "输入消息…",
  "chat.tabGlobal": "全服",
  "chat.tabClan": "战团",
  "chat.send": "发送",
  "chat.translateToggle": "翻译消息",
  "chat.translatedFrom": (_f: Fmt, language: string) => `译自${language}`,
  "chat.showOriginal": "显示原文",
  "chat.showTranslation": "显示译文",
  "chat.translateNeedsDownload": (_f: Fmt, languages: string) => `翻译${languages}需要浏览器下载一次语言模型。`,
  "chat.translateNeedsDetector": "翻译需要浏览器下载一次语言模型。",
  "chat.translateDownload": "下载",
  "chat.translateDownloading": (_f: Fmt, percent: number) => `正在下载翻译模型：${percent}%`,
  // ── Patch notes ─────────────────────────────────────────────────────────────
  "patchNotes.heading": "更新日志",
  "patchNotes.readAll": "查看全部更新日志",

  "tips.heading": "提示",
  "tips.next": "下一条提示",
  "tips.dontShow": "不再显示",
  "tips.sendModifiers.title": "跳过圆环直接派兵",
  "tips.sendModifiers.body":
    "拖拽时按住数字键可跳过圆环：1 到 9 派出驻军的 10% 到 90%，0 派出全部。按住 C 则派出刚好够占领目标的数量。",
  "tips.automation.title": "长期指令",
  "tips.automation.body":
    "拖拽时按住空格键，设定的是自动化而不是单次出击。此后只要源头超过阈值，就会自动攻击该目标。",
  "tips.boxSelect.title": "选中多颗行星",
  "tips.boxSelect.body":
    "B 键切换框选；在该模式下拉出的框会替换当前选择，除非按住 Shift。按住 Ctrl 或 Cmd 拖拽则无需开启该模式即可拉框，并且始终是追加。",
  "tips.pan.title": "移动镜头",
  "tips.pan.body":
    "WASD 或方向键平移视野。滚轮缩放，+ 和 - 也可以。出击拖拽时，把指针停在屏幕边缘同样会平移视野。",
  "tips.touch.title": "触屏操作",
  "tips.touch.body": "点击天体打开其菜单；即使有选择，按住天体也会打开其菜单或所有者卡片。从你的行星或恒星拖到目标，再在转盘上按发送；拖出圆环可撤销瞄准。有选择时，点击自己的天体可加入或移出选择。框选和追加框选按钮用于框选；双指捏合缩放。",
  "tips.install.title": "安装为应用",
  "tips.install.body":
    "把 SWARM 添加到主屏幕。它以全屏方式打开，没有浏览器界面遮挡。",
  "tips.invite.title": "邀请好友赚取点数",
  "tips.invite.body": (f: Fmt, reward: number, energy: number) =>
    `你的邀请链接在自定义面板里。通过链接进来的玩家累计能量达到 ${f.n(energy)} 时，你会得到 ${f.n(reward)} 点数，而且获得奖励的邀请数量没有上限。`,
  "tips.borderToll.title": "挑选跨界目标",
  "tips.borderToll.body": (f: Fmt, graceDays: number, decayPerDay: number, openDays: number) =>
    `庇护新玩家的星系在创建后的头 ${f.n(graceDays)} 天内无法抵达。此后过路费每天下降 ${f.n(decayPerDay)}%，到第 ${f.n(openDays)} 天降为 0。总有一个星系完全没有边界。`,
  "tips.instability.title": "星系无法永存",
  "tips.instability.body": (f: Fmt, instabilityDays: number, startRate: number) =>
    `星系的黑洞在诞生 ${f.n(instabilityDays)} 天后失稳，开始消耗自己的驻军，第一天消耗 ${f.n(startRate)} 个巨型探测器，此后每天消耗量翻倍。降到 0 时星系坍缩，不会支付给任何人。`,
  "tips.collapse.title": "让星系坍缩",
  "tips.collapse.body": (f: Fmt, megaprobes: number) =>
    `坍缩黑洞需要 ${f.n(megaprobes)} 个巨型探测器驻守，且星系内每颗恒星都归你或你的部落盟友所有。它让你在任何地方拥有的每颗恒星永久每分钟多产 1 点能量，在该星系持有恒星的每位部落成员同样获得这一提升。`,

  "quest.heading": "任务",
  "quest.show": "展开任务",
  "quest.hide": "收起任务",
  "quest.conquerPlanet.title": "占领一颗行星",
  "quest.conquerPlanet.body":
    "从你的行星拖到目标行星上松手。会出现一个圆环：拖动它选择派出多少探针，松手即可出发。（快捷方式：拖动时按住 0 表示全部派出。）",
  "quest.conquerPlanet.bodyTouch":
    "从你的行星拖到目标行星上，然后松开手指。会出现一个圆环：转动它选择派出多少探针，再点发送。",
  "quest.expand.title": "扩张",
  "quest.expand.body": (f: Fmt, count: number) =>
    `继续占领中立行星，直到拥有 ${f.n(count)} 颗。行星上的数字是它的守军，任何比它大的探针群都能占领它。`,
  "quest.gather.title": "集结探针",
  "quest.gather.body":
    "从你的一颗行星拖到你的另一颗行星上，探针会加入它的守军。你的每颗行星都会生产探针，把它们集中到一颗行星上是攒够升级费用的快速方法。",
  "quest.upgradePlanet.title": "升级一颗行星",
  "quest.upgradePlanet.body": (f: Fmt, cost: number) =>
    `在一颗行星上集结 ${f.n(cost)} 个探针，点击它并在菜单中选择升级。买得起升级的行星会闪烁。等级越高，生产越快。`,
  "quest.conquerSun.title": "占领一颗恒星",
  "quest.conquerSun.body": (f: Fmt, cost: number) =>
    `从你的一颗行星拖到恒星上。抵达时每 ${f.n(cost)} 个探针合成 1 个超级探针，余数作废。恒星上的数字是守卫它的超级探针数量，你需要比它更多。`,
  "quest.skip": "跳过教程",
  "quest.skipTitle": "跳过教程？",
  "quest.skipDetail": (_f: Fmt, amount: string) =>
    `所有任务都将标记为完成，剩余的奖励（${amount}）不会发放。战团、科技、指挥和外观会立即出现。`,
  "quest.skipConfirm": "跳过教程",
  "quest.toast.complete": (_f: Fmt, title: string, reward: string) =>
    `任务完成：${title}。+${reward}`,
  "quest.toast.unlocked": (_f: Fmt, names: string) =>
    `顶栏新增：${names}。`,

  "tech.velocity": "航速",
  "tech.construction": "建造",
  "tech.defense": "防御",
  "tech.toughness": "韧性",
  "tech.conversion": "转化",
  "tech.assault": "突击",
  "tech.salvage": "回收",
  "tech.navigation": "导航",
  "tech.terraforming": "改造",
  "tech.velocity.desc": (_f: Fmt, x: string) => `蜂群速度 ${x}×`,
  "tech.construction.desc": (_f: Fmt, x: string) => `产量 ${x}×`,
  "tech.defense.desc": (_f: Fmt, x: string) => `恒星或基地附近防御 ${x}×`,
  "tech.toughness.desc": (_f: Fmt, pct: string) => `挽回 ${pct}% 的损失`,
  "tech.conversion.desc": (_f: Fmt, pct: string) => `超级探针便宜 ${pct}%`,
  "tech.assault.desc": (_f: Fmt, x: string) => `恒星或基地附近攻击 ${x}×`,
  "tech.salvage.desc": (_f: Fmt, pct: string) => `进攻损失回收 ${pct}%`,
  "tech.navigation.desc": (_f: Fmt, pct: string) => `跨星系损失减少 ${pct}%`,
  "tech.terraforming.desc": (_f: Fmt, pct: string) => `行星升级便宜 ${pct}%`,
  "tech.branch.economy": "经济",
  "tech.branch.offense": "进攻",
  "tech.branch.defense": "防御",
  "tech.branch.logistics": "后勤",
  "tech.requires": (_f: Fmt, name: string, level: number) => `需要${name} ${level} 级`,
  "tech.resetAll": "重置全部升级",
  "tech.max": "MAX",
  "tech.energyBlurb":
    "能量来自恒星。升级只在你或战团盟友的恒星或基地半径内生效。",
  "tech.energyLine": (f: Fmt, energy: number) => `能量：${f.n(energy)}`,
  "tech.collapseBonus": (f: Fmt, count: number, rate: number) =>
    `${f.n(count)} 次坍缩，每颗恒星现在产出 ${f.n(rate)} 点而不是 1 点`,
  "tech.level": (f: Fmt, level: number) => `${f.n(level)} 级`,
  "tech.energyProgress": (f: Fmt, have: number, cost: number) => `${f.n(have)} / ${f.n(cost)} 能量`,
  "tech.costEnergy": (f: Fmt, cost: number) => `${f.n(cost)} 能量`,
  "tech.refundsEnergy": (f: Fmt, amount: number) => `返还 ${f.n(amount)} 能量`,
  "tech.resetFor": (f: Fmt, cost: number) => `重置全部升级 · ${f.n(cost)} 点数`,
  "tech.resetConfirmDetail": (f: Fmt, cost: number, refund: number) =>
    `花费 ${f.n(cost)} 点数，将每项升级重置为 0 级并返还 ${f.n(refund)} 能量。`,

  "common.confirm": "确认",
  "common.ok": "确定",
  "common.saving": "保存中…",
  "common.cancel": "取消",
  "common.close": "关闭",
  "install.label": "Install",
  "install.title": "安装应用",
  "install.cta": "安装 SWARM",

  // ── 安装提示（移动设备，加载时弹窗） ────────────────────────────────────────────
  "installPrompt.title": "安装 SWARM",
  "installPrompt.body":
    "将 SWARM 添加到主屏幕。它以全屏模式打开，没有浏览器地址栏。",
  "installPrompt.install": "安装",

  "install.iosHelp": "点按浏览器工具栏中的分享按钮，然后选择添加到主屏幕。",

  // 连接状态，在连接断开期间于游戏内显示。登录界面不显示，它有自己直接读取 ConnectPhase 的状态行。
  "conn.reconnecting": "正在重新连接。当前画面是断线前的状态，你的操作不会被发送。",
  "conn.offline": "无连接。当前画面是断线前的状态，你的操作不会被发送。",
  // ── 战团 ───────────────────────────────────────────────────────────────────────
  "panel.clan": "战团",
  "clan.notInAClan": "你还没有加入任何战团。",
  "clan.energyNote":
    "能量、科技和声望从不共享，始终属于你自己的账号。加入后，你的升级在战团盟友的恒星或基地半径内也会立即生效。",
  "clan.verifyToJoin": "验证邮箱后才能创建或加入战团。",
  "clan.namePlaceholder": "战团名称",
  "clan.usernamePlaceholder": "用户名",
  "clan.unknownClan": "未知战团",
  "clan.unknownPlayer": "未知",
  "clan.roleOwner": "团长",
  "clan.roleLeader": "首领",
  "clan.promote": "提升",
  "clan.demote": "降级",
  "clan.promoteToLeader": "提升为首领",
  "clan.demoteToMember": "降为普通成员",
  "clan.error.emptyName": "名称不能为空",
  "clan.error.playerNotFound": "找不到该玩家",
  "clan.error.playerNotVerified": "该玩家尚未验证邮箱",
  "clan.create": "创建战团",
  "clan.disband": "解散战团",
  "clan.leave": "退出战团",
  "clan.kick": "移出",
  "clan.invite": "邀请",
  "clan.join": "加入",
  "clan.decline": "拒绝",
  "clan.pendingInvites": "待处理的邀请",
  "clan.invitePlayer": "邀请玩家",
  "clan.badgeOwner": "团长",
  "clan.badgeLeader": "首领",
  "clan.members": "成员",

  "player.focusOnMap": "在地图上查看",
  "player.clanMember": "战团成员",
  "player.kickFromClan": "移出战团",
  "player.inviteToClan": "邀请加入战团",
  "player.cancelInvite": "撤回邀请",
  "player.planetsCount": (f: Fmt, n: number) => `星球：${f.n(n)}`,
  "player.galaxiesCollapsed": (f: Fmt, n: number) => `已坍缩星系：${f.n(n)}`,
  "player.energyPerSunPerMin": (f: Fmt, rate: number) => `${f.n(rate)} 能量/恒星/分钟`,
  "player.invitedYouToJoin": (_f: Fmt, clanName: string | null) =>
    `邀请你加入${clanName ?? "所在战团"}`,

  // ── 账户 ───────────────────────────────────────────────────────────────────────
  "panel.account": "账户",
  "user.guest": "访客",
  "user.usernamePlaceholder": "用户名",
  "user.editUsername": "修改用户名",
  "user.verified": "已验证",
  "user.linkEmail": "绑定邮箱",
  "user.changeEmail": "更换邮箱",
  "user.error.usernameLength": (f: Fmt, max: number) => `用户名需为 1-${f.n(max)} 个字符`,
  "user.error.usernameTaken": "该用户名已被占用",
  "user.error.usernameFailed": "用户名保存失败，请再试一次。",
  "user.guestWarning":
    "访客账户不是永久的，过一段时间可能会失去访问权限。绑定邮箱即可保住账户。",
  "user.mailOnNewGalaxy": "有新星系诞生时给我发邮件",
  "user.showTips": "游戏加载时显示提示",
  "user.colourVision": "色觉",
  "user.colourVision.default": "默认",
  "user.colourVision.protanDeutan": "红色盲 / 绿色盲（红绿）",
  "user.colourVision.tritan": "蓝色盲（蓝黄）",
  "user.colourVision.highContrast": "高对比度",
  "user.logOut": "退出登录",
  "user.logOutGuestWarning":
    "退出登录会放弃这个访客账号。没有邮箱就无法再回到它，并且在本设备上再次游玩需要一个账号。",
  "user.restart": "重新开始",
  "user.confirmRestart": "确认重新开始",
  "user.restartWarning": "这会让你出局，并在一颗新行星上重新开始。",
  "user.restarting": "正在重新开始…",
  "user.restartFailed": "重新开始失败，请再试一次。",
  "outOfPlanets.title": "已无行星",
  "outOfPlanets.detail": "你没有任何行星、恒星、黑洞、基地或陨石。重新开始会把你放到一个新的母星系，并保留你的用户名、颜色、点数、科技和声望。",

  // ── 邮箱验证 ───────────────────────────────────────────────────────────────────
  "verify.sending": "正在发送…",
  "verify.sendCode": "发送验证码",
  "verify.codeSentTo": (_f: Fmt, email: string) =>
    `验证码已发送至 ${email}，请输入 6 位验证码。`,
  "verify.codePlaceholder": "000000",
  "verify.verifying": "正在验证…",
  "verify.verify": "验证",
  "verify.error.sendFailed": "邮件发送失败",
  "verify.error.failed": "验证失败",
  "verify.error.badEmail": "请输入有效的邮箱地址",
  "verify.error.badCode": "请输入 6 位验证码",
  "verify.enterEmail": "输入邮箱以登录",
  "verify.title": "登录或注册",
  "verify.recoverHint": "同一个邮箱可以在任何设备上找回你的账号。",
  "verify.reEnterEmail": "使用其他邮箱",
  "verify.emailPlaceholder": "email@example.com",
  "verify.newEmailPlaceholder": "new-email@example.com",
  "api.verify.invalidEmail": "邮箱地址无效",
  "api.verify.authRequired": "需要登录令牌",
  "api.verify.sendFailed": "验证邮件发送失败",
  "api.verify.invalidCode": "验证码无效",
  "api.verify.noPending": "没有待处理的验证。请重新获取验证码。",
  "api.verify.expired": "验证码已过期。请重新获取。",
  "api.verify.tooManyAttempts": "尝试次数过多。请重新获取验证码。",
  "api.verify.unavailable": "服务暂不可用，请稍后再试。",
  "api.verify.failed": "验证失败",
  "api.verify.emailTaken": "该邮箱已属于另一个账户。",

  // ── 事务邮件 ───────────────────────────────────────────────────────────────────
  "email.newGalaxy.subject": "SWARM - 新星系已经诞生！",
  "email.newGalaxy.lead": "刚刚诞生了一个<strong>新星系</strong>。",
  "email.newGalaxy.body": "趁它还没被占满，先划下一块地盘。",
  "email.newGalaxy.cta": "回到游戏，占领属于你的疆域！",
  "email.unsubscribe": "退订通知邮件",
  "email.verify.subject": "你的 SWARM 验证码",
  "email.verify.lead": "输入此验证码以验证你的邮箱：",
  "email.verify.expires": (_f: Fmt, minutes: number) => `此验证码将在 ${minutes} 分钟后失效。`,

  // ── 外观与商店 ─────────────────────────────────────────────────────────────────
  "panel.cosmetics": "个性化",
  "skins.commandCenter": "指挥中心",
  "skins.rent": "租用",
  "skins.renew": "续期",
  "skins.colour": "颜色",
  "skins.colourHue": "色相",
  "skins.applyColour": "应用颜色",
  "skins.skins": "外观",
  "skins.particleEffects": "粒子效果",
  "skins.emotes": "表情",
  "skins.emoteFree": "免费",
  "skins.emoteOwned": "已拥有",
  "skins.emotesNote": (f: Fmt, minutes: number) => `在你拥有的任意天体的转盘中选择“表情”。所有人都能看到它 ${f.n(minutes)} 分钟。`,
  "skins.equip": "装备",
  "skins.equipped": "已装备",
  "skins.copy": "复制",
  "skins.copied": "已复制",
  "skins.noInvites": "暂无邀请记录。",
  "skins.generatingLink": "正在生成你的链接…",
  "skins.verifyToSpend":
    "验证邮箱后才能消费点数和继续购买。从陨石和任务中赢得的点数会一直保留。",
  "skins.inviteFriends": "邀请好友",
  "skins.referralLine": (f: Fmt, reward: number, energy: number) =>
    `通过你的链接进来的人累计达到 ${f.n(energy)} 能量时，你可获得 ${f.n(reward)} 点数。`,
  "skins.buyFor": (f: Fmt, price: number) => `购买 · ${f.n(price)}`,
  "skins.buyNamed": (_f: Fmt, name: string) => `购买${name}`,
  "skins.spendDetail": (f: Fmt, price: number, before: number, after: number) =>
    `花费 ${f.n(price)} 点数 — 余额 ${f.n(before)} → ${f.n(after)}。`,
  "skins.creditsBalance": (f: Fmt, credits: number) => `点数：${f.n(credits)}`,
  "skins.packBonus": (f: Fmt, n: number) => `+${f.n(n)} 奖励`,
  "skins.bonusEndsIn": (_f: Fmt, name: string, left: string) => `${name}还剩 ${left}`,
  "skins.bestValue": "最划算",
  "sale.body": "倒计时结束前，每个点数包都会额外赠送点数。",
  "sale.name.irregular": "奖励点数",
  "sale.name.christmas": "圣诞奖励",
  "sale.name.black-friday-2026": "黑色星期五奖励",
  "skins.inviteStats": (f: Fmt, invited: number, rewarded: number, earned: number) =>
    `邀请 ${f.n(invited)} 人 · 获得奖励 ${f.n(rewarded)} 人 · 赚取 ${f.n(earned)} 点数`,
  "skins.applyColourFor": (f: Fmt, price: number) => `应用颜色 · ${f.n(price)} 点数`,

  // ── 环形菜单 ───────────────────────────────────────────────────────────────────
  "radial.close": "关闭",
  "radial.cancel": "取消",
  "radial.upgrade": "升级",
  "radial.build": "建造",
  "radial.mark": "标记",
  "radial.owner": "所有者",
  "radial.abandon": "放弃",
  "radial.auto": "自动",
  "radial.select": "选中",
  "radial.selected": "已选",
  "radial.collapse": "坍缩",
  "radial.unstableIn": (_f: Fmt, duration: string) => `不稳定，剩余 ${duration}`,
  "radial.unstableBite": (f: Fmt, count: number, duration: string) =>
    `${duration} 后吞噬 ${f.n(count)} 个巨型探针`,
  "radial.unstableHold": (f: Fmt, perDay: number) => `每天 ${f.n(perDay)} 个可维持`,
  "radial.blackHole": "黑洞",
  "radial.intergalactic": "跨星系",
  "radial.someIntergalactic": "部分来源为跨星系",
  "radial.unreachable": "无法抵达",
  "radial.lostInTransit": (f: Fmt, pct: number) => `途中损失 ${f.n(pct)}%`,
  "radial.unreachableDetail": "那个星系仍在保护期内",
  "rim.give": "赠送",
  "rim.rename": "命名",
  "rim.emote": "表情",
  "rim.emoteShield": "盾牌",
  "rim.emoteSwords": "双剑",
  "rim.emoteAngry": "愤怒",
  "rim.emoteLaughing": "大笑",
  "rim.emoteQuestion": "疑问",
  "rim.emoteExclamation": "警告",
  "rim.emoteSkull": "骷髅",
  "rim.emoteBrain": "大脑",
  "rim.emoteBomb": "炸弹",
  "radial.takesIt": "可攻占",
  "radial.levelsUp": "可升级",
  "radial.needAtLeast": (f: Fmt, n: number) => `至少需要 ${f.n(n)}`,
  "radial.nothingArrives": "什么都送不到",
  "radial.set": "设置",
  "radial.upgradeCost": (f: Fmt, held: number, cost: number) => `${f.n(held)} / ${f.n(cost)} 探针`,
  "radial.collapseCost": (f: Fmt, megaprobes: number, threshold: number) =>
    `${f.n(megaprobes)} / ${f.n(threshold)} 巨型探针`,
  "radial.countingSuns": "正在统计这个星系的恒星",
  "radial.collapseNeedsOwner": "只有拥有者可以坍缩",
  "radial.sunControl": (f: Fmt, friendly: number, required: number) =>
    `${f.n(friendly)} / ${f.n(required)} 恒星`,

  // ── 进入界面 ───────────────────────────────────────────────────────────────────
  "landing.play": "开始游戏",
  "landing.retry": "重试",
  "landing.statusConnecting": "正在连接服务器…",
  "landing.statusAccount": "正在检查你的账号…",
  "landing.statusGalaxy": "正在载入星系…",
  "landing.statusEntering": "正在进入星系…",
  "landing.tagline": "免费太空策略 MMO —— 在浏览器里征服星系",
  "landing.connectFailed": "连接失败，服务器可能已下线。",
  "landing.generatingWorld": "正在生成你的世界…",
  "attest.checking": "正在检查你的浏览器…",
  "attest.challenge": "确认你是真人后即可继续游戏。",
  "attest.required": "这需要一次快速的浏览器检查。请重试。",
  "attest.blocked": "浏览器检查无法完成，因此你的操作被拒绝。如果你使用脚本拦截器，请允许 challenges.cloudflare.com 并重新加载。",
  "api.attest.unavailable": "浏览器检查不可用。请稍后再试。",
  "api.attest.rejected": "浏览器检查被拒绝。",
  "landing.login": "登录",
  "landing.skipAsGuest": "以访客身份游玩",
  "landing.guestFailed": "无法开始访客会话。",
  "landing.spawnTimedOut": "服务器没有响应，请再试一次。",
  "landing.guestNeedsAccount": "此浏览器阻止了访客游玩所需的设备校验。请用邮箱创建账号后游玩。",
  "landing.guestDeviceTaken": "此设备上已有一个访客账号。请用邮箱创建账号后游玩。",
  "landing.guestNetworkLimit": "今天从此网络创建的访客账号过多。请用邮箱创建账号后游玩。",
  "landing.worldGenerating": "世界还在生成中，请稍后再试。",
  "landing.navHome": "首页",
  "landing.navHowToPlay": "玩法说明",
  "landing.navStrategy": "策略",
  "landing.navLeaderboard": "排行榜",

  // ── 地图：模式与拖拽读数 ───────────────────────────────────────────────────────
  "rim.mapDefault": "默认",
  "rim.mapStrategic": "战略",
  "rim.mapLogistics": "补给",
  "rim.noAuto": "清自动",
  "rim.clear": "清空",
  "rim.box": "框选",
  "rim.cursor": "光标",
  "canvas.cursorHelp": "地图光标（M）：箭头键在天体间移动并读出每一个",
  "rim.boxAdd": "追加框选",

  "drag.auto": "自动",
  "drag.firesAt": (f: Fmt, threshold: number, unit: string) =>
    `达到 ${f.n(threshold)} ${unit}时发射`,
  "drag.releaseOnTarget": "在目标上松手",
  "drag.percentOfUnits": (f: Fmt, pct: number, count: number, unit: string) =>
    `${f.n(pct)}% · ${f.n(count)} ${unit}`,
  "drag.unitsAvailable": (f: Fmt, count: number, unit: string) =>
    `可用 ${f.n(count)} ${unit}`,
  "drag.arrivesAs": (f: Fmt, count: number, unit: string) => `抵达时为 ${f.n(count)} ${unit}`,
  "drag.upTo": (f: Fmt, count: number, unit: string) => `最多 ${f.n(count)} ${unit}`,
  "drag.takesWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · 可攻占`,
  /** Held C on a friendly planet: the exact payload that buys it its next level. */
  "drag.levelsUpWith": (f: Fmt, count: number, unit: string) =>
    `${f.n(count)} ${unit} · 可升级`,
  "drag.intergalactic": (f: Fmt, pct: number) => `跨星系 - 途中损失 ${f.n(pct)}%`,
  "drag.unreachable": "无法抵达 - 那个星系仍在保护期内",
  "drag.legend": "按住 0-9 发送对应比例，C 恰好攻占或升级，空格设为自动",
  "drag.legendTouch": "松手即可选择数量；转盘会标出恰好攻占或升级的数量，还有自动按钮",
  "drag.sourcesInRange": (f: Fmt, eligible: number, total: number, noun: string, time: string) =>
    `${f.n(total)} 个${noun}中的 ${f.n(eligible)} 个${time ? ` · ${time}` : ""}`,

  // ── 地图：提示 ─────────────────────────────────────────────────────────────────
  "toast.autoRelayAt": (f: Fmt, threshold: number) =>
    `自动转运已设为 ${f.n(threshold)} 个超级探针。`,
  "toast.autoAttackAt": (f: Fmt, threshold: number) =>
    `自动攻击已设为 ${f.n(threshold)} 个探针。`,
  "toast.autoAttackCleared": (f: Fmt, count: number, noun: string) =>
    `已清除 ${f.n(count)} 个${noun}上的自动攻击。`,
  "toast.autoAttackSetAt": (f: Fmt, count: number, noun: string, threshold: number, unit: string) =>
    `已在 ${f.n(count)} 个${noun}上设置自动攻击，阈值 ${f.n(threshold)} ${unit}。`,
  "toast.rateLimited": (f: Fmt, seconds: number) =>
    `同时操作过多。${f.n(seconds)} 秒后恢复操作。`,
  "toast.autoUpgradeSet": (f: Fmt, count: number, noun: string) =>
    `已在 ${f.n(count)} 个${noun}上开启自动升级。`,
  "toast.autoUpgradeCleared": (f: Fmt, count: number, noun: string) =>
    `已清除 ${f.n(count)} 个${noun}上的自动升级。`,
  "toast.gave": (f: Fmt, count: number, noun: string, name: string) =>
    `已将 ${f.n(count)} 个${noun}赠予 ${name}。`,

  // ── 把天体赠予战团成员 ─────────────────────────────────────────────────────────
  "give.pickTitle": "赠予",
  "give.noClanmates": "你是战团中唯一的成员。",
  "give.confirmTitle": "赠予战团成员",
  "give.confirmDetail": (f: Fmt, count: number, noun: string, name: string) =>
    `把 ${f.n(count)} 个${noun}交给 ${name}。探针与等级保留，其上的自动化会被清除，之后只有 ${name} 能把它们还回来。`,
  "give.confirm": "赠送",
  "rename.title": "命名",
  "rename.placeholder": "名称",
  "rename.hint": (f: Fmt, max: number) =>
    `最多 ${f.n(max)} 个字符。名称不可重复。留空即可删除名称。`,
  "rename.error.length": (f: Fmt, max: number) => `名称最多 ${f.n(max)} 个字符`,
  "rename.error.taken": "该名称已被使用",
  "rename.error.verify": "验证邮箱后才能命名",
  "rename.error.failed": "无法保存名称，请重试。",

  "flash.belowMegaprobeFloor": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% 不足从这里合成 1 个巨型探针所需的 ${f.n(floor)} 个超级探针。`,
  "flash.belowSuperProbeFloor": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% 不足从这里合成 1 个超级探针所需的 ${f.n(floor)} 个探针。`,
  "flash.belowBorderSuperProbes": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% 不足以让 ${f.n(floor)} 个超级探针撑过星系边界。`,
  "flash.belowBorderProbes": (f: Fmt, pct: number, floor: number) =>
    `${f.n(pct)}% 不足以让 ${f.n(floor)} 个探针撑过星系边界。`,
  "flash.unreachableGalaxy": "那个星系仍在保护期内，它的边界会摧毁你送去的一切。",
  "flash.cannotTake": (f: Fmt, count: number, unit: string) =>
    `需要 ${f.n(count)} ${unit} 才能攻占`,
  /** Held C on a friendly planet this source cannot fund a level for. Doubles as the
   *  drag readout line, so the release refuses with the wording the preview showed. */
  "flash.cannotLevelUp": (f: Fmt, count: number, unit: string) =>
    `下一级还需要 ${f.n(count)} ${unit}`,
  "flash.sunSwarmsTargets": "恒星蜂群只能抵达恒星和黑洞。",
  "flash.planetsCannotReachBlackHole": "行星够不到黑洞，请从恒星发送。",

  // ── 地图：选择工具栏 ───────────────────────────────────────────────────────────
  "select.clearSelection": "清空选择",
  "select.upgrade": "升级所选行星（仅限费用足够的）",
  "select.enableAutoUpgrade": "对所选行星开启自动升级",
  "select.disableAutoUpgrade": "对所选行星关闭自动升级",
  "select.removeAutoAttacks": "清除选区的自动攻击",
  "select.give": "把所选天体赠予战团成员",
  "canvas.boxSelectHelp": "框选：在空白处拖动以选中自己的行星（B）。按住 Shift 可追加到选择。",
  "canvas.boxSelectAddHelp": "框选（追加）：每个框都会加入当前选择，而不是替换它。",
  "rim.linesAll": "线条",
  "rim.linesSwarms": "蜂群",
  "rim.linesNone": "隐藏",
  "canvas.linesAllHelp": "线条：显示自动化和蜂群。点击隐藏自动化线条。",
  "canvas.linesSwarmsHelp": "线条：只显示飞行中的蜂群。点击隐藏所有线条。",
  "canvas.linesNoneHelp": "线条：已隐藏。蜂群只显示头部和数量。点击显示所有线条。",
  "canvas.tapTargetToSend": "点一个目标即可发送",
  "rim.zoomIn": "放大",
  "rim.zoomOut": "缩小",
  "canvas.zoomInHelp": "放大。按住可持续放大。",
  "canvas.zoomOutHelp": "缩小。按住可持续缩小。",
  "radial.baseUpgradeCost": (f: Fmt, held: number, cost: number) =>
    `${f.n(held)} / ${f.n(cost)} 超级探针`,
  "canvas.raiseBaseTitle": "建立基地？",
  "canvas.raiseBaseDetail":
    "这会在该格子上放置你的1级基地。建立不花费任何资源，不包含超级探针，在你补充它之前不会产生任何东西。当它为空时，任何敌方势力都可以占领它。",
  "canvas.raiseBaseConfirm": "建立",
  "canvas.abandonBaseTitle": "放弃这个基地？",
  "canvas.abandonBaseDetailEmpty":
    "基地将被移除，格子随即空出。你可以立刻建立新基地。",
  "canvas.abandonBaseDetailSupplied":
    "基地变为中立，你将失去其中的超级探针。它不向任何人支付，耗尽后消失。",
  "canvas.abandonBaseConfirm": "放弃",
  "flash.raiseNoModifiers": "建立基地不消耗探针。松开时请勿按住任何键。",
  "canvas.collapseBlackHole": "使黑洞坍缩",
  "canvas.collapseWarning": (f: Fmt, before: number, after: number) =>
    `这会摧毁整个星系，其中每一颗行星和恒星，包括你自己的。你将获得一级声望：你拥有的每颗恒星在任何地方永久每分钟产出 ${f.n(after)} 能量，而不是 ${f.n(before)}。在此星系拥有恒星的每位氏族成员也会升一级。`,

  // ── 指挥中心，其余部分 ─────────────────────────────────────────────────────────
  "cc.apply": "执行",
  "cc.addFilter": "添加筛选条件",
  "cc.chooseFilterPlaceholder": "选择筛选条件…",
  "cc.mapSelection": "地图选择",
  "cc.useMapSelection": "使用地图选择",
  "cc.daysLeft": (f: Fmt, days: number) => `剩余 ${f.n(days)} 天`,
  "cc.haveCredits": (f: Fmt, credits: number) => `你有 ${f.n(credits)} 点数，可在外观中获取更多。`,
  "cc.rentBlurb": (
    f: Fmt,
    monthCredits: number,
    monthDays: number,
    dayCredits: number,
    dayDays: number,
  ) =>
    `指挥中心按条件筛选行星、恒星和黑洞，并对全部目标执行同一个操作。${f.n(monthCredits)} 点数换 ` +
    `${f.n(monthDays)} 天，或 ${f.n(dayCredits)} 点数换 ${f.n(dayDays)} 天。用它设置的自动化在订阅` +
    `到期后仍会继续运行。`,
  "cc.rentFor": (f: Fmt, credits: number, days: number) =>
    `租用 · ${f.n(credits)} 点数 · ${f.n(days)} 天`,
  "cc.renewFor": (f: Fmt, credits: number, days: number) =>
    `续期 · ${f.n(credits)} 点数 · ${f.n(days)} 天`,
  "cc.rentDetail": (f: Fmt, credits: number, days: number) =>
    `${f.n(credits)} 点数换 ${f.n(days)} 天的指挥中心使用权。`,
  "cc.renewDetail": (f: Fmt, credits: number, days: number, daysLeft: number) =>
    `${f.n(credits)} 点数会在剩余的 ${f.n(daysLeft)} 天上再加 ${f.n(days)} 天。`,
  "cc.tally": (f: Fmt, matched: number, total: number, noun: string, changing: number) =>
    `${f.n(total)} 个${noun}中匹配 ${f.n(matched)} 个 · ${f.n(changing)} 个会变化`,
  "cc.skippedBelowFloor": (f: Fmt, skipped: number) =>
    `跳过 ${f.n(skipped)} 个，载荷低于最低发送量`,
  "cc.countedFirst": (f: Fmt, limit: number, noun: string) =>
    `只统计了前 ${f.n(limit)} 个${noun}，实际总数更高。`,

  // ── 相对时间 ───────────────────────────────────────────────────────────────────
  "time.justNow": "刚刚",
  "time.minutesAgo": (f: Fmt, n: number) => `${f.n(n)} 分钟前`,
  "time.hoursAgo": (f: Fmt, n: number) => `${f.n(n)} 小时前`,
  "time.daysAgo": (f: Fmt, n: number) => `${f.n(n)} 天前`,

  // ── 事件：标题 ─────────────────────────────────────────────────────────────────
  "log.title.attacked": "行星遭到攻击",
  "log.title.base_raised": "基地已建立",
  "log.title.base_lost": "基地休眠",
  "log.title.base_expired": "基地移除",
  "log.title.base_module": "模块已建成",
  "log.built.refinery": "精炼厂已建成",
  "log.built.generator": "已升级为发电机",
  "log.built.reactor": "已升级为反应堆",
  "log.built.beacon": "信标已建成",
  "log.built.array": "已升级为阵列",
  "log.built.projector": "已升级为投射器",
  "log.built.shipyard": "船坞已建成",
  "log.built.warpGate": "已升级为曲速门",
  "log.built.bastion": "堡垒已建成",
  "log.built.citadel": "已升级为城塞",

  // Base modules: the Build panel
  "module.refinery": "精炼厂",
  "module.generator": "发电机",
  "module.reactor": "反应堆",
  "module.beacon": "信标",
  "module.array": "阵列",
  "module.projector": "投射器",
  "module.shipyard": "船坞",
  "module.warpGate": "曲速门",
  "module.bastion": "堡垒",
  "module.citadel": "城塞",
  "build.line.energy": "能量",
  "build.line.radius": "半径",
  "build.line.launch": "发射",
  "build.line.defence": "防御",
  "build.title": (f: Fmt, name: string, level: number) => `${name}，${f.n(level)} 级`,
  "build.baseFallback": "基地",
  "build.slotsUsed": (f: Fmt, used: number, total: number) => `已用 ${f.n(used)} / ${f.n(total)} 个槽位`,
  "build.economy": (f: Fmt, burn: number, pay: number) => `每分钟消耗 ${f.n(burn)}，产出 ${f.n(pay)} 点能量`,
  "build.nothing": "尚未建造",
  "build.effect.energy": (f: Fmt, n: number) => `每分钟 ${f.n(n)} 点能量`,
  "build.effect.radius": (f: Fmt, r: number) => `科技半径 ${f.n(r)}`,
  "build.effect.shipyard": "向恒星和黑洞发射超级探针",
  "build.effect.warpGate": "发射可经任意友方曲速门跃迁",
  "build.effect.defence": (f: Fmt, mult: number) => `驻军对攻击者按 x${f.n(mult)} 计算`,
  "build.action.build": (f: Fmt, step: string, slots: number) =>
    `建造${step}（${f.n(slots)} 个槽位）`,
  "build.action.upgrade": (f: Fmt, step: string, delta: number) =>
    `升级为${step}（+${f.n(delta)} 个槽位）`,
  "build.complete": "已完成",
  "build.reason.slots": (f: Fmt, missing: number, level: number) =>
    `还差 ${f.n(missing)} 个槽位，请先将基地升到 ${f.n(level)} 级`,
  "build.reason.full": (f: Fmt, missing: number, max: number) =>
    `比 ${f.n(max)} 级基地的槽位还多需要 ${f.n(missing)} 个`,
  "build.reason.supply": "请先为基地补给",
  "build.confirmTitle": (_f: Fmt, step: string, name: string) => `在${name}上建造${step}？`,
  "build.confirmDetail": (f: Fmt, slots: number) =>
    `共占用 ${f.n(slots)} 个槽位，且无法拆除。`,
  "build.confirm": "建造",
  "build.legacyNote": (f: Fmt, energy: number, radius: number) =>
    `该基地仍按旧规则运行：每分钟 ${f.n(energy)} 点能量，半径 ${f.n(radius)}。建造第一个模块后将改为模块制，所有槽位为空。`,

  // Clan markers
  "marker.title": "战团标记",
  "marker.attack": "进攻",
  "marker.defend": "防御",
  "marker.supply": "补给",
  "marker.clear": "清除",
  "log.title.clan_marker": "战团标记",
  "log.clanMarker.attack": (_f: Fmt, name: string) => `${name} 标记了一个需要进攻的天体`,
  "log.clanMarker.defend": (_f: Fmt, name: string) => `${name} 标记了一个需要防御的天体`,
  "log.clanMarker.supply": (_f: Fmt, name: string) => `${name} 标记了一个需要补给的天体`,
  "clan.markers": "标记",
  "clan.markersEmpty": "暂无标记。",
  "clan.markerRow": (f: Fmt, kind: string, body: string, name: string, minutes: number) =>
    `${kind}：${body}，由 ${name} 设置，剩余 ${f.n(minutes)} 分钟`,

  // Warp Gate jumps in the send dial
  "jump.label": "跃迁经过",
  "jump.none": "无，直接飞行",
  "jump.gate": (_f: Fmt, gate: string, owner: string) => `${gate} (${owner})`,
  "jump.loss": (f: Fmt, pct: number) => `跃迁时损失 ${f.n(pct)}%`,
  "jump.lossToll": (f: Fmt, pct: number, toll: number) => `跃迁时损失 ${f.n(pct)}%，随后在边境再损失 ${f.n(toll)}%`,
  "logs.group.bases": "基地",
  "log.baseRaised": "基地已建立",
  "log.baseLost": "基地超级探针耗尽并进入休眠",
  "log.baseExpired": "基地空置太久，已被移除",
  "log.capturedBase": "已占领无主基地",
  "log.gaveBase": (f: Fmt, count: string, name: string) => `将 ${f.n(Number(count))} 座基地赠予 ${name}`,
  "log.receivedBase": (f: Fmt, count: string, name: string) => `从 ${name} 处获得 ${f.n(Number(count))} 座基地`,
  "log.title.conquered": "占领行星",
  "log.title.lost": "失去行星",
  "log.title.supported": "行星获得增援",
  "log.title.incoming": "有攻击来袭",
  "log.title.sun_attacked": "恒星遭到攻击",
  "log.title.sun_conquered": "占领恒星",
  "log.title.sun_lost": "失去恒星",
  "log.title.sun_supported": "恒星获得增援",
  "log.title.sun_incoming": "有攻击扑向恒星",
  "log.title.bh_attacked": "黑洞遭到攻击",
  "log.title.bh_conquered": "占领黑洞",
  "log.title.bh_lost": "失去黑洞",
  "log.title.bh_supported": "黑洞获得增援",
  "log.title.bh_incoming": "有攻击扑向黑洞",
  "log.title.bh_unstable": "黑洞失稳",
  "log.title.bh_collapsed": "星系坍缩",
  "log.title.clan_invite": "战团邀请",
  "log.title.clan_joined": "新战团成员",
  "log.title.clan_kicked": "被移出战团",
  "log.title.gave": "已赠出",
  "log.title.received": "已收到",
  "log.title.meteorite": "领取陨石奖励",
  "log.title.referral": "邀请奖励到账",
  "log.title.command": "指挥中心",
  "log.title.default": "事件",

  // ── 事件：正文 ─────────────────────────────────────────────────────────────────
  "log.incoming": (f: Fmt, name: string, probes: string) =>
    `${name} 发射了 ${f.n(+probes)} 个探针`,
  "log.sunIncoming": (f: Fmt, name: string, probes: string) =>
    `${name} 向你的恒星发射了 ${f.n(+probes)} 个探针`,
  "log.bhIncoming": (f: Fmt, name: string, probes: string) =>
    `${name} 向黑洞发射了 ${f.n(+probes)} 个超级探针`,

  "log.sentProbes": (f: Fmt, name: string, n: string) => `${name} 派出了 ${f.n(+n)} 个探针`,
  "log.sentSuperProbes": (f: Fmt, name: string, n: string) =>
    `${name} 派出了 ${f.n(+n)} 个超级探针`,
  "log.sentMegaprobes": (f: Fmt, name: string, n: string) =>
    `${name} 派出了 ${f.n(+n)} 个巨型探针`,

  "log.repeat": (f: Fmt, sentence: string, n: string) => `${sentence}（${f.n(+n)} 次）`,

  "log.takenFrom": (_f: Fmt, name: string) => `从 ${name} 手中夺得`,
  "log.lostTo": (_f: Fmt, name: string) => `被 ${name} 夺走`,
  "log.capturedNeutralPlanet": "占领了一颗无主行星",
  "log.capturedNeutralSun": "用超级探针占领了一颗无主恒星",
  "log.capturedNeutralBlackHole": "占领了一个无主黑洞",
  "log.blackHoleUnstable": (f: Fmt, hours: string) =>
    `正在消耗驻军，按当前速率还剩 ${f.n(+hours)} 小时`,
  "log.blackHoleCollapsed": "驻军耗尽，星系坍缩，没有支付给任何人",
  "log.collapsePrestige": (f: Fmt, rate: string) =>
    `威望 +1。你名下的每颗恒星现在每分钟产出 ${f.n(+rate)} 点能量`,
  "log.sunConqueredFrom": (_f: Fmt, name: string) => `用超级探针从 ${name} 手中夺得`,
  "log.sunLostTo": (_f: Fmt, name: string) => `在 ${name} 的超级探针攻势下失守`,

  "log.meteorite": (f: Fmt, credits: string) => `+${f.n(+credits)} 点数`,
  "log.referral": (f: Fmt, name: string, energy: string, credits: string) =>
    `${name} 已累计达到 ${f.n(+energy)} 能量。+${f.n(+credits)} 点数`,

  "log.clanInvite": (_f: Fmt, clan: string, sender: string) => `${clan} — ${sender}`,
  "log.clanJoined": (_f: Fmt, joiner: string, clan: string) => `${joiner} — ${clan}`,
  "log.clanKicked": (_f: Fmt, clan: string, leader: string) => `${clan} — ${leader}`,

  // 一对日志类型涵盖三种天体，因此天体名写在键里而不是作为参数传入：只有这样，各语言才能
  // 把名词放在自己语法要求的位置。
  "log.gavePlanet": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} 颗行星已赠予 ${name}`,
  "log.receivedPlanet": (f: Fmt, count: string, name: string) =>
    `收到来自 ${name} 的 ${f.n(+count)} 颗行星`,
  "log.gaveSun": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} 颗恒星已赠予 ${name}`,
  "log.receivedSun": (f: Fmt, count: string, name: string) =>
    `收到来自 ${name} 的 ${f.n(+count)} 颗恒星`,
  "log.gaveBlackHole": (f: Fmt, count: string, name: string) =>
    `${f.n(+count)} 个黑洞已赠予 ${name}`,
  "log.receivedBlackHole": (f: Fmt, count: string, name: string) =>
    `收到来自 ${name} 的 ${f.n(+count)} 个黑洞`,

  "log.command": (f: Fmt, subject: string, changed: string, matched: string) =>
    `匹配的 ${f.n(+matched)} 个${subjectNoun(subject)}中，有 ${f.n(+changed)} 个发生了变化`,
  "log.commandSkipped": (
    f: Fmt,
    subject: string,
    changed: string,
    matched: string,
    skipped: string,
  ) =>
    `匹配的 ${f.n(+matched)} 个${subjectNoun(subject)}中，有 ${f.n(+changed)} 个发生了变化，${f.n(+skipped)} 个因载荷低于最低发送量被跳过`,
  "log.commandOutOfCpu": (
    f: Fmt,
    subject: string,
    changed: string,
    matched: string,
    skipped?: string,
  ) =>
    `${zh["log.command"](f, subject, changed, matched)}，CPU 用尽后停止${skipped && +skipped > 0 ? `，${f.n(+skipped)} 个因载荷低于最低发送量被跳过` : ""}`,

  // ── 被拒绝的操作与确认 ─────────────────────────────────────────────────────────────────────
  "common.cannotUndo": "我知道这个操作无法撤销。",
  "fail.clanCreate": "无法创建氏族。名称可能已被使用。",
  "fail.clanLeave": "无法退出氏族。",
  "fail.clanDisband": "无法解散氏族。",
  "fail.clanJoin": (f: Fmt, max: number) =>
    `无法加入氏族。每个氏族最多 ${f.n(max)} 名成员，这个氏族可能已满。`,
  "fail.skipTutorial": "无法跳过教程。",
  "fail.clanDecline": "无法拒绝邀请。",
  "fail.clanInvite": "邀请被拒绝。氏族可能已满，或该玩家已被邀请或已在氏族中。",
  "fail.clanWithdraw": "无法取消邀请。",
  "fail.clanRole": "无法更改角色。",
  "fail.clanKick": "无法将该玩家移出氏族。",
  "fail.chatSend": "消息未发送。",
  "fail.chatTooFast": "发送太快，请等几秒。",
  "fail.chatDuplicate": "你刚刚发送过这条消息。",
  "fail.cosmetic": "无法应用更改。",
  "fail.emote": "表情设置失败。",
  "fail.purchase": "购买被拒绝，未花费点数。",
  "fail.checkout": "无法打开结账页面，请重试。",
  "fail.techUpgrade": "升级被拒绝，未消耗能量。",
  "fail.techReset": "重置被拒绝，未花费点数。",
  "fail.setting": "无法保存设置。",
  "fail.upgrade": "升级被拒绝。",
  "fail.abandon": "放弃被拒绝。",
  "fail.build": "建造被拒绝。",
  "fail.jump": "跃迁被拒绝。",
  "fail.send": "发送被拒绝。",
  "fail.marker": "标记被拒绝。",
  "fail.collapse": "坍缩被拒绝，未摧毁任何东西。",
  "fail.give": "转交被拒绝，所有权未变更。",
  "fail.rent": "指挥中心购买被拒绝，未花费点数。",
  "fail.boost": "加速购买被拒绝，未花费点数。",
  "fail.presetDelete": (_f: Fmt, name: string) => `无法删除"${name}"。`,
  "confirm.disbandTitle": "解散氏族",
  "confirm.disbandDetail": (_f: Fmt, name: string) => `${name} 及其待处理邀请将被删除，所有成员都会离开。与前氏族成员共同控制的太阳会重新计算，可能易主。`,
  "confirm.leaveTitle": "退出氏族",
  "confirm.leaveDetail": (_f: Fmt, name: string) => `你将退出 ${name}。重新加入需要新的邀请。与其成员共同控制的太阳会重新计算，可能易主。`,
  "confirm.kickTitle": (_f: Fmt, name: string) => `将 ${name} 移出氏族`,
  "confirm.kickDetail": "对方需要新的邀请才能重新加入。共同控制的太阳会重新计算，可能易主。",
  "confirm.presetDeleteDetail": "预设及其计划将被删除。",
  "common.delete": "删除",

  // ── 按钮不可用的原因 ──────────────────────────────────────────────────────────────────────
  "skins.notEnoughCredits": (f: Fmt, price: number, have: number) => `需要 ${f.n(price)} 点数，你有 ${f.n(have)}。`,

  // ── 推送通知问题 ────────────────────────────────────────────────────────────────────────
  "logs.pushDenied": "此网站的通知已在浏览器设置中被阻止。",
  "logs.pushFailed": "无法开启通知，请重试。",

  // ── 指挥中心结果 ────────────────────────────────────────────────────────────────────────
  "cc.ran": (_f: Fmt, action: string) => `"${action}"已执行。改动见日志。`,
  "cc.runFailed": (_f: Fmt, action: string) => `"${action}"被拒绝。没有任何改动，也未消耗 CPU。`,

  // ── 措辞调整 ────────────────────────────────────────────────────────────────────────
  "select.count": (f: Fmt, n: number, noun: string) => `已选中 ${f.n(n)} 个${noun}`,
  "canvas.mapModeTitle": (_f: Fmt, label: string) => `${label}地图`,
  "clan.sentInvites": "已发送邀请",
  "clan.full": (f: Fmt, max: number) => `氏族已满（${f.n(max)} 名成员）。`,
  "installPrompt.dontShow": "不再显示",
  "shortcuts.title": "键盘和鼠标",
  "shortcuts.open": "快捷键",
  "shortcuts.pan": "WASD，或不在地图光标模式下的箭头键：移动摄像机",
  "shortcuts.zoom": "+ 和 -，或鼠标滚轮：缩放",
  "shortcuts.box": "B：切换框选。按住 Shift 键时向选择中添加",
  "shortcuts.ctrlDrag": "按住 Ctrl 或 Cmd 拖动：无需开启模式的框选，总是添加",
  "shortcuts.digits": "拖动发射时按 0 到 9：发送 10% 到 90%，0 发送全部",
  "shortcuts.exact": "拖动发射时按 C：恰好发送攻占目标或让其升级所需的数量",
  "shortcuts.space": "拖动发射时按住空格：设置自动化，而不是只发射一次",
  "shortcuts.escape": "Escape：关闭最上层的对话框、面板或菜单，然后清除选择",
  "shortcuts.enemy": "点击敌方天体：打开其所有者的卡片",
  "shortcuts.help": "?：显示此列表",
  "shortcuts.mapFocus": "M、Tab 或光标按钮：开启或关闭地图光标模式。之后箭头键在天体间移动并读出每一个",
  "shortcuts.mapShift": "在地图上按住 Shift 加箭头键：只移动到与当前天体所有者相同的天体",
  "shortcuts.mapPages": "在地图上按 Page Up 和 Page Down：在你自己的天体间移动。Home 跳转到最强的一个",
  "shortcuts.mapInfo": "在地图上按 R：按方向读出周围情况。L：读出这里在星系中的位置。I：读出来袭攻击",
  "shortcuts.mapSend": "地图光标模式下按空格：将该天体加入或移出选择。Enter：执行在那里点按会做的事，如果有选择就发送该选择",
  "a11y.mapRole": "星系地图",
  "a11y.mapCursorLabel": "星系地图。按 M 使用地图光标：箭头键在天体之间移动，R 读出周围情况，L 读出你的位置，I 读出来袭攻击。空格选择，Enter 执行操作。问号列出所有按键。",
  "cursor.on": "地图光标已开启。",
  "cursor.off": "地图光标已关闭。",
  "cursor.empty": "这里还没有加载任何内容，试试方向键或 Home。",
  "cursor.dir.n": "北",
  "cursor.dir.ne": "东北",
  "cursor.dir.e": "东",
  "cursor.dir.se": "东南",
  "cursor.dir.s": "南",
  "cursor.dir.sw": "西南",
  "cursor.dir.w": "西",
  "cursor.dir.nw": "西北",
  "cursor.rel.self": "你的",
  "cursor.rel.ally": "友方",
  "cursor.rel.enemy": "敌方",
  "cursor.rel.neutral": "中立",
  "cursor.bodyHead": (_f: Fmt, relation: string, kind: string) => `${relation} ${kind}`,
  "cursor.level": (f: Fmt, level: number) => `等级 ${f.n(level)}`,
  "cursor.owner": (_f: Fmt, name: string) => `所有者 ${name}`,
  "cursor.step": (f: Fmt, dir: string, cells: number, body: string) => `${dir}方，${f.n(cells)} 格：${body}`,
  "cursor.nothing": (_f: Fmt, dir: string) => `${dir}方还没有加载任何内容。视角正在移向${dir}方。`,
  "cursor.noOwn": "你在地图上没有任何天体。",
  "cursor.radarHead": (f: Fmt, radius: number) => `${f.n(radius)} 格范围内`,
  "cursor.radarEmpty": (f: Fmt, radius: number) => `${f.n(radius)} 格范围内没有加载任何内容。`,
  "cursor.radarSector": (f: Fmt, dir: string, counts: string, nearest: number) =>
    `${dir}方：${counts}，最近 ${f.n(nearest)} 格`,
  "cursor.radar.self": (f: Fmt, n: number) => `${f.n(n)} 个己方`,
  "cursor.radar.ally": (f: Fmt, n: number) => `${f.n(n)} 个友方`,
  "cursor.radar.enemy": (f: Fmt, n: number) => `${f.n(n)} 个敌方`,
  "cursor.radar.neutral": (f: Fmt, n: number) => `${f.n(n)} 个中立`,
  "cursor.whereGalaxy": (f: Fmt, cells: number, dir: string, galaxy: bigint, toEdge: number) =>
    `星系 ${f.n(galaxy)}，距中心 ${f.n(cells)} 格，位于${dir}方，距边缘还有 ${f.n(toEdge)} 格`,
  "cursor.whereCentre": (f: Fmt, galaxy: bigint, toEdge: number) => `星系 ${f.n(galaxy)} 的中心，距边缘 ${f.n(toEdge)} 格`,
  "cursor.whereDeep": (f: Fmt, galaxy: bigint, toEdge: number, dir: string) =>
    `深空。星系 ${f.n(galaxy)} 的边缘在${dir}方 ${f.n(toEdge)} 格处`,
  "cursor.whereNowhere": "深空，未加载任何星系",
  "cursor.nearestOwn": (f: Fmt, cells: number, dir: string) => `你最近的天体在${dir}方 ${f.n(cells)} 格`,
  "cursor.incoming": (f: Fmt, n: number) => `${f.n(n)} 股敌方虫群来袭`,
  "cursor.incomingOne": (f: Fmt, probes: number, dir: string, seconds: number, target: string) =>
    `${f.n(probes)} 个，来自${dir}方，${f.duration(seconds * 1000)}后到达${target ? `，目标 ${target}` : ""}`,
  "cursor.incomingNone": "没有敌方虫群来袭。",
  "cursor.cannotSend": "所选无法从这里发送。",
  "cursor.outOfRange": "超出所选的范围。",
  "cursor.sendTime": (_f: Fmt, time: string) => `发送需要 ${time}`,
  "cursor.changedHands": (_f: Fmt, body: string) => `所有权变更：${body}`,
  "cursor.selection": (f: Fmt, n: number) => `已选中 ${f.n(n)} 个`,
  "cursor.cannotSelect": "此天体无法被选择。",
  "cursor.noMenu": "此天体没有菜单。",

  // ── 界面提示 ──────────────────────────────────────────────────────────────────────────
  "skins.previewing": "仅为预览。按下按钮之前不会购买或装备任何东西。",
  "common.previousPage": "上一页",
  "common.nextPage": "下一页",

  // ── 外观名称 ──────────────────────────────────────────────────────────────────────────
  "skins.none": "无",

  // ── 攻击转盘 ──────────────────────────────────────────────────────────────────────────
  "radial.send": "发送",
  "radial.clearAutoTitle": "移除自动化",
  "radial.clearAutoDetail": "这些来源将不再自动发送到此目标。可以在转盘中重新设置。",

  // ── 触屏手势 ──────────────────────────────────────────────────────────────────────────
  "drop.cometFromSun": "恒星虫群无法到达彗星，请从行星发送。",
  "drop.blackHoleFromPlanet": "行星无法到达黑洞，请从恒星发送。",
  "drop.baseFromSun": "恒星虫群无法到达基地，请从行星发送。",
  "drop.planetFromSun": "恒星虫群只能到达恒星和黑洞。",
  "drop.planetFromBase": "船坞只能到达恒星、黑洞和友方曲速门。",
  "toast.zoomInToLaunch": "放大后才能发射。缩得这么远时，拖动会平移地图。",
  "radial.reinforce": "增援",
  "canvas.tapToEditSelection": "拖动以发送，点击自己的天体以加入或移出",

  // ── 触屏原因 ──────────────────────────────────────────────────────────────────────────
  "select.allMaxed": "所选行星都已满级，没有可自动化的内容。",
  "select.noAutoToClear": "所选天体都没有可移除的自动化。",
  "logs.showOnMap": "在地图上显示",

  // ── 转盘原因 ──────────────────────────────────────────────────────────────────────────
  "radial.autoUnreachable": "暂时无法对此目标设置自动化：其星系仍处于保护期。",

  // ── 无障碍与键盘游戏 ─────────────────────────────────────────────────────────────────
  "a11y.withUnread": (_f: Fmt, name: string) => `${name}，未读`,
  "a11y.guestAccount": (_f: Fmt, name: string) => `${name}，访客账号`,
  "a11y.mainNav": "主菜单",
  "a11y.mapLabel": "星系地图。使用定位面板（F）通过键盘操作你的行星和恒星。",
  "a11y.skipToFocus": "跳转至定位面板",
  "a11y.rank": "排名",
  "a11y.you": "（你）",
  "a11y.done": "完成",
  "a11y.bodyMenu": (_f: Fmt, kind: string) => `${kind}菜单`,
  "a11y.sortedAsc": "升序排列",
  "a11y.sortedDesc": "降序排列",
  "a11y.dialSendLabel": "发送的探针",
  "a11y.dialThresholdLabel": "自动化阈值",
  "a11y.dialThreshold": (f: Fmt, value: number, unit: string) => `${f.n(value)} ${unit}`,
  "a11y.dialExact": (f: Fmt, label: string, probes: number) => `${label}：${f.n(probes)} 探针`,
  "a11y.dialNothing": (f: Fmt, percent: number) => `${f.n(percent)}%，无法到达`,
  "a11y.dialPercent": (f: Fmt, percent: number, sent: number, arriving: number, time: string) =>
    `${f.n(percent)}%，发送 ${f.n(sent)}，约 ${f.n(arriving)} 到达${time ? `，${time} 旅程时间` : ""}`,
  "a11y.announceEvents": "为屏幕阅读器读出游戏事件",
  "focus.actions": "操作",
  "focus.actionsFor": (_f: Fmt, body: string) => `${body} 的操作`,
  "focus.targets": "目标",
  "focus.targetsFor": (_f: Fmt, body: string) => `${body} 的目标`,
  "focus.selectBody": (_f: Fmt, body: string) => `选择 ${body}`,
  "focus.selectAll": (_f: Fmt, count: string, noun: string) => `选择全部 ${count} 个匹配的${noun}`,
  "focus.deselectAll": (_f: Fmt, count: string, noun: string) => `取消选择全部 ${count} 个匹配的${noun}`,
  "focus.showOnMap": (_f: Fmt, body: string) => `${body}，在地图上显示`,
  "focus.filters": "筛选",
  "focus.filters.active": "筛选（启用）",
  "focus.filter.search": "ID 或名称",
  "focus.filter.minProbes": "至少探针数",
  "focus.filter.minLevel": "级别范围起始",
  "focus.filter.maxLevel": "级别范围结束",
  "focus.filter.galaxy": "星系",
  "focus.filter.galaxyAny": "任意",
  "focus.filter.galaxyN": (_f: Fmt, id: string) => `星系 ${id}`,
  "focus.filter.auto": "自动化",
  "focus.filter.clear": "清除筛选",
  "focus.auto.any": "任意",
  "focus.auto.upgradeOn": "自动升级启用",
  "focus.auto.upgradeOff": "自动升级禁用",
  "focus.auto.attackOn": "自动攻击启用",
  "focus.auto.attackOff": "自动攻击禁用",
  "focus.auto.relayOn": "中继启用",
  "focus.auto.relayOff": "中继禁用",
  "focus.count": (_f: Fmt, shown: string, total: string, noun: string) => `显示 ${shown} / ${total} ${noun}`,
  "focus.col.distance": "距离",
  "focus.bodies.noMatch": "没有符合筛选条件的项目。",
  "focus.targets.note": "靠近此天体且已加载到地图上的目标，最近的优先。",
  "focus.targets.empty": "暂无可达范围内的已加载对象。",
  "focus.targets.heading": "目标",
  "focus.targets.count": (_f: Fmt, n: string) => `${n} 个目标`,
  "focus.rel.self": (_f: Fmt, kind: string) => `你的 ${kind}`,
  "focus.rel.ally": (_f: Fmt, kind: string) => `团 ${kind}`,
  "focus.rel.enemy": (_f: Fmt, kind: string) => `敌方 ${kind}`,
  "focus.rel.neutral": (_f: Fmt, kind: string) => `中立 ${kind}`,
  "focus.target.garrison": (f: Fmt, probes: number) => `${f.n(probes)} 探针`,
  "focus.target.distance": (f: Fmt, cells: number) => `${f.n(cells)} 格距离`,
  "focus.target.travel": (_f: Fmt, time: string) => `${time} 旅程`,
  "focus.target.toll": (f: Fmt, pct: number) => `边界损失 ${f.n(pct)}%`,
  "focus.target.outOfRange": "超出范围",
  "focus.target.takesIt": (f: Fmt, probes: number) => `${f.n(probes)} 探针可占领`,
  "focus.target.levelsUp": (f: Fmt, probes: number) => `${f.n(probes)} 探针可升级`,
  "focus.target.send": "发送…",
  "focus.target.sendTo": (_f: Fmt, target: string) => `发送到 ${target}`,

  // ── 页面标题 ──────────────────────────────────────────────────────────────────────────
  "a11y.pageTitle": "开始玩 Swarm MMO",
};

/** 指挥中心摘要所统计的名词。中文不随数量变化，所以不需要数量。 */
function subjectNoun(subject: string): string {
  if (subject === "sun") return "恒星";
  if (subject === "blackhole") return "黑洞";
  if (subject === "base") return "基地";
  return "行星";
}
