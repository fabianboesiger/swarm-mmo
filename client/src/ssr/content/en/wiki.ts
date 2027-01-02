// The English wiki, and the source the other locales are translated from.
//
// Written for a player who has a question while the game is open, not for someone reading
// the source. CLAUDE.md has the rules; the short version is that a page states what the
// player does, what it costs and what happens, and leaves out how the renderer draws it
// and which edge case the server checks first.
//
// Bodies are trusted, hand-authored HTML (intentional <b>/<table>) and are injected raw by
// the page component. Everything else on a page - nav label, title, description, heading,
// lead - is rendered as text and escaped, so those fields carry plain "&", not "&amp;".
//
// JSX-free on purpose: the Playwright specs import this module, and they are transpiled by
// Playwright's own toolchain, which does not know about the Preact JSX runtime.
import { PLAY_PATH } from "../../site.js";
import type { Balance } from "../numbers.js";
import type { WikiPage } from "../../types.js";

const SUFFIX = " — Swarm MMO Wiki";

// ── Sub-pages ─────────────────────────────────────────────────────────────────

export function wikiPages(b: Balance): WikiPage[] {
  return [
  {
    page: "getting-started",
    slug: "getting-started",
    nav: "Getting Started",
    title: "How to Play Swarm MMO: First Steps" + SUFFIX,
    description:
      "How to play Swarm MMO: take neutral planets by dragging probes at them, upgrade the ones you keep, and collapse a galaxy's black hole to win.",
    heading: "Getting Started",
    lead: "A short overview of the game for new players.",
    body: `
<p>Press <a href="${PLAY_PATH}">Play</a> and you spawn with one home planet surrounded by neutral ones. Every planet you own makes probes over time, and probes are how you take more planets. Production runs on the server, so it continues, and your planets stay attackable, whether or not your browser is connected.</p>
<p>If you come from OGame, Galcon or another space strategy game, the <a href="/space-strategy-games">comparison pages</a> say what carries over and what does not.</p>
<h2>Your first moves</h2>
<ol>
<li><b>Take the neutrals.</b> Drag from your home planet to a neutral one and send probes. Every planet you take adds to your production, so expand early. On a touchscreen, tap your planet, choose <b>Send</b>, then tap the neutral planet.</li>
<li><b>Watch your borders.</b> Other players spawn near you. Planets changing colour around you mean someone is expanding in your direction. The galaxy you spawn in is closed to attack from other galaxies for its first ${b.gracePeriodDays} days, but the players spawning alongside you inside it are not.</li>
<li><b>Upgrade.</b> A level-10 planet makes ten times what a level-1 planet makes. Upgrade the planets you intend to hold.</li>
</ol>
<h2>Quests</h2>
<p>Five one-off quests cover those first moves. The current one is named in the <b>next goal</b> chip next to your resources at the top left; Expand and Upgrade a Planet show a progress meter on it. Tap the chip to open the full quest list. Each quest pays <b>${b.questReward} credits</b> once, and a card at the top announces the reward and the next quest. The map marks the target of the current quest; on a phone, an arrow at the screen edge points to it while it is off screen. Finishing a later quest completes the earlier ones. The <b>Skip tutorial</b> button in the quest list marks all remaining quests as done and unlocks Clan, Tech, Command Center and Customize at once, but skipped quests pay no credits, now or later.</p>
<p>During the first quest your planet is tagged <b>You</b> and the target <b>Target</b>, and a card beside your planet walks through the first send. When the first quest is done, a four-step tour points out the resource bar, the next goal chip, Empire and Help. Help can replay it.</p>
<ol>
<li><b>Conquer a planet.</b> Own a second planet alongside your home planet.</li>
<li><b>Expand.</b> Own ${b.questExpandPlanets} planets.</li>
<li><b>Gather probes.</b> Send probes from one of your planets to another of your own.</li>
<li><b>Upgrade a planet.</b> Take any planet to level 2.</li>
<li><b>Conquer a sun.</b> Send probes at a sun; every ${b.superProbeCost} become 1 super-probe on arrival and the rest is lost. You need more super-probes than the number on the sun (see <a href="/wiki/suns">Suns</a>).</li>
</ol>
<p>Quest credits work on a guest account. Spending credits needs a verified email (see <a href="/wiki/cosmetics">Credits &amp; Cosmetics</a>).</p>
<p>Each network can create at most <b>${b.guestCreationsPerIpPerDay}</b> new guest accounts per day. Signing in with a verified email skips this limit.</p>
<h2>Coming back</h2>
<p>After five minutes or more away, a card says how long you were gone, about how many probes your planets made, what you took and lost, and what the next goal is.</p>
<h2>Tips</h2>
<p>Once the quests are done, one tip is drawn at random each time the game loads and shown in the middle of the screen; it starts on a beginner tip. <b>Next tip</b> steps through the rest, <b>Close</b> puts it away until the next load, and <b>Don't show again</b> stops it for good. The checkbox in the <b>Account</b> panel turns it back on.</p>
<h2>Losing everything</h2>
<p>Losing every planet you hold does not end the game. A popup offers <b>Restart</b> for a fresh home system as soon as you have nothing left, and the <b>Account</b> panel's own <b>Restart</b> is there any time before that. Either way keeps your username, colour, credits, tech and prestige.</p>
<h2>How you win</h2>
<p>Every galaxy has a <b>black hole</b> at its core. Hold ${b.collapseSunControlPct}% of the galaxy's suns, yourself or with clan allies, capture the black hole, stockpile <b>${b.collapseThreshold} megaprobes</b> there, and collapse it.</p>
<p>A collapse destroys the whole galaxy, your own holdings included, and permanently raises the energy every sun you own produces. <a href="/wiki/black-holes">Black Holes</a> has the path; <a href="/wiki/prestige">Prestige</a> has the reward.</p>`,
    related: ["planets", "attacking", "black-holes", "prestige", "cosmetics"],
  },
  {
    page: "planets",
    slug: "planets",
    nav: "Planets",
    title: "Planets, Production & Upgrades" + SUFFIX,
    description:
      "How planets work in Swarm MMO: probe production per minute, planet levels, upgrade costs, and why there is no capacity cap.",
    heading: "Planets",
    body: `
<p>Every planet you own makes one probe per minute per level: a <b>level-1</b> planet makes 1, a <b>level-10</b> planet 10. There is <b>no capacity limit</b> and probes never decay, so a planet can sit on a stockpile for as long as you leave it alone.</p>
<p>The big number on a planet is its probes. Its level is the ring of ${b.maxPlanetLevel} segments just outside the rim, filled clockwise from the top; when an upgrade is affordable, the next segment pulses. A planet on Auto-upgrade carries a small chevron badge on the ring. A planet of yours with no relay that is either off Auto-upgrade or already at the top level carries a small pause badge.</p>
<h2>Upgrading</h2>
<p>Click one of your planets to see its details or upgrade it. An upgrade costs <b>${b.upgradeCostPerLevel} &times; level&sup2; probes</b>, counted from the level you are leaving:</p>
<ul>
<li>${b.upgradeToLevel2} probes to reach level 2</li>
<li>${b.upgradeToLevel3} probes for level 3</li>
<li>${b.upgradeToLevel4} probes for level 4, and so on up to level ${b.maxPlanetLevel}</li>
</ul>
<p>An upgrade adds 1 probe a minute, so it takes as many minutes to earn back as it cost probes: ${b.upgradeToLevel2} minutes for level 2, ${b.upgradeToLevel4} for level 4. Upgrade the planets you expect to hold, and spend the rest on expansion.</p>
<p>Turn on <b>Auto-upgrade</b> in the planet menu and a planet upgrades itself whenever it can afford to (see <a href="/wiki/automation">Automation</a>). Dragging from another of your planets with <b>C</b> held sends exactly the probes this one still needs for its next level; with Auto-upgrade on, the upgrade fires the moment the swarm lands.</p>
<p>Under the upgrade price, the planet menu shows about how many minutes until the planet can pay it at its current rate.</p>
<p>A <a href="/wiki/meteorites">meteorite</a> is the exception. It produces nothing and cannot be upgraded.</p>`,
    related: ["getting-started", "attacking", "meteorites", "automation", "notifications"],
  },
  {
    page: "meteorites",
    slug: "meteorites",
    nav: "Meteorites",
    // Plain "&": these fields are rendered as JSX children and escaped once. The entity
    // that used to be here was escaped again and showed up as literal "&amp;" in the tab.
    title: "Meteorites & Free Credits" + SUFFIX,
    description:
      "Meteorites are temporary bodies in Swarm MMO. Hold one for the hour it lasts and it pays 1 credit, one of three ways to earn credits without buying them.",
    heading: "Meteorites",
    lead: "Temporary bodies that pay a credit to whoever holds them at the end.",
    body: `
<p>A meteorite lands on an empty tile in every galaxy every <b>${b.meteoriteSpawnMinutes} minutes</b> and lasts <b>1 hour</b>. Hold it when the hour is up and you are paid <b>${b.meteoriteReward} credit</b>.</p>
<p>It is drawn as an irregular amber rock. Its hour is shown as twelve five-minute segments around it that empty as time runs out, with the time left written underneath.</p>
<h2>Taking one</h2>
<p>A meteorite starts neutral and is captured like any other planet (see <a href="/wiki/attacking">Attacking &amp; Capture</a>). What it costs depends on where it landed: meteorites in the outer half of a galaxy hold <b>${b.neutralProbeRimMin} to ${b.neutralProbeRimMax} probes</b>, and the garrison climbs toward the core, up to <b>${b.neutralProbeCoreMin} to ${b.neutralProbeCoreMax} probes</b> at the centre. Most land in the outer half.</p>
<p>It has no level and produces <b>no probes</b>, so its garrison only changes when swarms arrive or leave. You cannot upgrade it, and you cannot point an <a href="/wiki/automation">automation</a> at it, since it would be gone within the hour. Take one by hand.</p>
<h2>The payout</h2>
<p>Whoever owns the meteorite when the hour ends gets the credit, and it disappears. One nobody took, or one that fell back to neutral, pays nothing. Probes sitting on it are lost with it, and so are swarms still on their way.</p>
<p>Meteorites are the steady way to earn credits without buying them, and they work on a guest account. <a href="/wiki/cosmetics">Credits &amp; Cosmetics</a> lists the other free sources.</p>`,
    related: ["planets", "attacking", "cosmetics"],
  },
  {
    page: "attacking",
    slug: "attacking",
    nav: "Attacking & Capture",
    title: "Attacking, Capture & Swarm Speed" + SUFFIX,
    description:
      "Combat in Swarm MMO: launch swarms, capture enemy and neutral planets, and use launch position to control swarm speed.",
    heading: "Attacking & Capture",
    body: `
<p>Drag from your planet to a target, then release to open the send dial and pick how many probes to send. The cursor shows the <b>travel time</b> while you drag. Inside your own galaxy every probe arrives, so there is <b>no loss in transit</b>.</p>
<h2>Capture</h2>
<p>Your probes fight the defenders on arrival. Finish with more probes than the defender and the planet is yours. A tie goes to the defender, so taking a planet needs the garrison plus one. Probes sent to your own planets, or to an ally's, <b>reinforce</b> them instead.</p>
<p>What you have to beat is the garrison at <b>arrival</b>, not the one on the planet when you launch. A level-${b.maxPlanetLevel} defender adds ${b.maxPlanetOutput} probes a minute the whole time your swarm is in the air, and <a href="/wiki/energy-and-tech">Defense</a> can make a garrison count for up to &times;${b.techMaxMult.defence}.</p>
<p>The send dial does that arithmetic for you. Drag from a single planet to the target and release, and the dial opens on exactly the number needed to <b>take it</b>, growth, Defense and your own Assault included, so taking a planet is drag to the target, then <b>Send</b>. The middle of the ring shows how many probes leave. A bar says what the send would do in words, such as "Takes it, 3 arrive in 0:15" or "Not enough, send at least 12", above the buttons <b>Cancel</b>, <b>Repeat</b> and <b>Send</b>. Dragging on the ring only re-aims it; releasing does not launch, and nothing leaves until you press Send or Enter. Hold <b>C</b> through the drag instead to send the same amount straight away, without opening the dial. On a planet of your own, or an ally's, there is nothing to capture, so the dial opens on the same kind of mark, and C sends the same way, for exactly what it needs for its next level instead.</p>
<p>The mark is only drawn for a single source. Several swarms arrive as separate battles, and <a href="/wiki/energy-and-tech">Toughness</a> gives the defender part of its losses back after each one, so a group attack has no single number to aim at.</p>
<p>A hit sends one ring outward from the body in the attacker's colour, and reinforcements arriving send one ring inward. Either way the number that arrived floats up briefly. A captured body's outline is redrawn in the new owner's colour, sweeping round from the side the swarm came in.</p>
<p>When an enemy swarm is flying at a planet, sun, base or black hole of yours or a clan member's, that body carries a countdown ring in the attacker's colour that empties until the swarm lands, with the time left beside it. It shows at every zoom and stays when <b>Lines</b> is set to <b>Hidden</b>.</p>
<h2>Speed depends on where you launch</h2>
<p>Swarm speed depends on <b>where the swarm launches from</b>, not on how many probes it carries. Swarms launched near a galaxy's rim move at up to <b>4&times;</b> the base speed, swarms from deep in the core at as little as <b>&frac14;&times;</b>. A slow swarm gives the defender more time to react.</p>
<p>Probes launched from a planet at the same target within a few seconds of an earlier swarm, while that swarm is still in flight, join it and arrive with it instead of forming a new swarm.</p>
<h2>Attacking another galaxy</h2>
<p>A new galaxy is normally <b>unreachable</b> for its first ${b.gracePeriodDays} days. Every launch into it from outside is refused, and those are the galaxies new players spawn into. Its black hole counts down the time remaining, and the galaxy is ringed on the map. After that, the same spot shows the current border toll, falling toward 0% as the galaxy ages. A galaxy stops taking new players the moment its border opens.</p>
<p>There is always somewhere to attack. When every galaxy with room left in it is still shielded, a galaxy is created with no border at all: no shield, and no toll at any age, so a swarm from anywhere arrives at full strength. Nobody spawns there. Take its black hole and another galaxy opens up elsewhere, and the one you took keeps its open border for good.</p>
<p>After that, part of a swarm is destroyed crossing the border. The toll starts at 100% and falls ${b.borderTollDecayPctPerDay}% a day as the galaxy ages, reaching 0% by day ${b.borderTollOpenDays}.</p>
<table>
<thead><tr><th>Galaxy age</th><th>Swarm lost at the border</th></tr></thead>
<tbody>
${b.borderToll.map((row) => `<tr><td>${row.age}d</td><td>${row.loss}%</td></tr>`).join("\n")}
</tbody>
</table>
<p>The toll applies to probes, super-probes and megaprobes alike, and to automations every time they fire. The attack dial shows the current figure before you send.</p>
<p>Because the border is taken before probes convert on arrival, the smallest attack that lands anything rises with the toll. On the first day a border opens, at 90% lost, one super-probe costs <b>${b.superProbeCostFirstDayOpen} probes</b> and one megaprobe <b>${b.megaProbeCostFirstDayOpen} super-probes</b>. Smaller launches are refused rather than accepted and lost.</p>
<p>Nothing is wasted above that floor: a send is trimmed to what converts, so ${b.trimExampleSend} probes aimed at a sun in your galaxy leave as ${b.trimExampleDelivered} and the planet keeps ${b.trimExampleKept}.</p>`,
    related: ["planets", "meteorites", "suns", "strategy", "notifications"],
  },
  {
    page: "bases",
    slug: "bases",
    nav: "Bases",
    title: "Bases: Modules, Energy and Defence" + SUFFIX,
    description:
      "Bases in Swarm MMO: drag from a planet to an empty cell to raise one, then fill one module slot per level. A base survives a galaxy collapse.",
    heading: "Bases",
    lead: "A base is the one body you build rather than find. It has one module slot per level, to fill with an energy source, a radius for field effects, launches or a tougher garrison. It belongs to no galaxy and keeps standing when the galaxy around it is destroyed.",
    body: `
<h2>Raising one</h2>
<p>Drag from one of your planets onto an empty cell. That raises a level-1 base of your own, holding no super-probes. Raising costs nothing and sends nothing.</p>
<p>In a galaxy that is still in its grace period you can raise a base only if you own a planet in it.</p>
<p>An empty base is <b>dormant</b>: it burns nothing, pays nothing and its field effects do nothing. It stays dormant until you send it super-probes. While it is empty, any enemy payload takes it, so a base raised within reach of an enemy is worth supplying straight away.</p>
<p>You can only have one dormant base at a time. The slot frees when you supply the base, when someone takes it, when you abandon it from its ring menu, or when it expires: a base that stays empty for ${b.baseDormantExpiryHours} hours is removed.</p>
<p>While it stands, nothing else is ever placed on its cell: not a planet or sun the galaxy generates, and not a meteorite.</p>
<h2>Upkeep</h2>
<p>A supplied base burns <b>its level in super-probes every minute</b>, whatever it has built: ${b.baseMaxUpkeep} a minute at level ${b.maxPlanetLevel}. Probe techs do not apply to a base; the four <a href="/wiki/energy-and-tech">base techs</a> do.</p>
<h2>Slots and modules</h2>
<p>A base has <b>one module slot per level</b>, so up to ${b.maxPlanetLevel}. It is raised with nothing built. Modules come in four lines of three steps each, and you build along each line one step at a time. A step's slot count is its total, so going from a Refinery to a Generator uses one more slot, not two. Each step keeps everything the step before it did.</p>
<table>
<thead><tr><th>Line</th><th>Step</th><th>Slots</th><th>Opens at</th><th>Effect</th></tr></thead>
<tbody>
<tr><td rowspan="3">Energy</td><td>Refinery</td><td>${b.energyStepSlots[0]}</td><td>Conversion ${b.techNeedStart}</td><td>${b.energyStepPerMin[0]} energy per minute</td></tr>
<tr><td>Generator</td><td>${b.energyStepSlots[1]}</td><td>Terraforming ${b.techNeedStep}</td><td>${b.energyStepPerMin[1]} energy per minute</td></tr>
<tr><td>Reactor</td><td>${b.energyStepSlots[2]}</td><td>Refining ${b.techNeedThird}</td><td>${b.energyStepPerMin[2]} energy per minute</td></tr>
<tr><td rowspan="3">Radius</td><td>Beacon</td><td>${b.radiusStepSlots[0]}</td><td>Assault ${b.techNeedStart}</td><td>Field effects reach ${b.radiusStepRadius[0]}</td></tr>
<tr><td>Array</td><td>${b.radiusStepSlots[1]}</td><td>Salvage ${b.techNeedStep}</td><td>Reach ${b.radiusStepRadius[1]}</td></tr>
<tr><td>Projector</td><td>${b.radiusStepSlots[2]}</td><td>Bombard ${b.techNeedThird}</td><td>Reach ${b.radiusStepRadius[2]}</td></tr>
<tr><td rowspan="3">Launch</td><td>Shipyard</td><td>${b.launchStepSlots[0]}</td><td>Velocity ${b.techNeedStart}</td><td>Launches super-probes at suns and black holes</td></tr>
<tr><td>Warp Gate</td><td>${b.launchStepSlots[1]}</td><td>Navigation ${b.techNeedStep}</td><td>Launches can jump through any friendly gate</td></tr>
<tr><td>Anchor</td><td>${b.launchStepSlots[2]}</td><td>Express ${b.techNeedThird}</td><td>A Warp Gate; jumps that exit here lose ${b.anchorLossPct}% instead of ${b.warpGateLossPct}%</td></tr>
<tr><td rowspan="3">Defence</td><td>Bastion</td><td>${b.defenceStepSlots[0]}</td><td>Defense ${b.techNeedStart}</td><td>The garrison counts &times;${b.defenceStepMult[0]} against attackers</td></tr>
<tr><td>Citadel</td><td>${b.defenceStepSlots[1]}</td><td>Toughness ${b.techNeedStep}</td><td>The garrison counts &times;${b.defenceStepMult[1]} against attackers</td></tr>
<tr><td>Fortress</td><td>${b.defenceStepSlots[2]}</td><td>Ramparts ${b.techNeedThird}</td><td>The garrison counts &times;${b.defenceStepMult[2]} against attackers</td></tr>
</tbody>
</table>
<p>Energy is paid every minute, and only while the base is supplied. A Reactor fits a level-${b.energyStepSlots[2]} base. The Radius line sets how far the base's <a href="/wiki/energy-and-tech">field effects</a> reach, up to ${b.baseRadiusMax} with a Projector. A base with nothing on the Radius line can carry no field effect. A field effect takes ${b.fieldHelperSlots} slots if it helps you and ${b.fieldHinderSlots} if it hinders enemies, on top of the lines. The launch line can only be built on a supplied base.</p>
<p>A step can be built only once your tech tree has opened it, in the column above. Building the first step of a line, or upgrading to the next, costs nothing, but it is permanent: a module can never be removed or downgraded. A built module stays when its owner has not reached the level that opens it, but it does nothing until they do. That covers a base that is captured or given away, and your own after a tech reset. A neutral base has no owner, so none of its modules work. To start over, abandon the base and raise a new one.</p>
<p><b>Shipyard.</b> A base with a Shipyard launches super-probes at suns and black holes the way a sun does: drag from the base onto the target to open the send dial, or select the base and click the target. In the void between galaxies its swarms travel at rim speed and pay the target galaxy's border toll. <b>Express</b> makes them faster.</p>
<p><b>Warp Gate.</b> Every supplied Warp Gate owned by you or a clan ally forms one network. When you launch from your own gate, the send dial has a <b>Jump via</b> selector listing the supplied friendly gates. It starts on the gate closest to the target, or on none if your own gate is closer. A jump destroys <b>${b.warpGateLossPct}%</b> of the payload, or ${b.anchorLossPct}% when the exit gate has an Anchor, then pays the usual border toll from the source gate's galaxy into the exit gate's galaxy. The rest leaves the exit gate at once and flies on at the exit gate's speed, paying the border toll from the exit gate's galaxy to the target, so a launch that crosses two borders this way pays two tolls. A source gate in deep space pays the exit galaxy's full toll; an exit gate in deep space crosses no border. A gate in a galaxy whose toll is 100%, such as one still in its grace period, cannot be jumped into and is not listed. Jumps between gates in the same galaxy cost only the loss. The swarm stays yours and never joins the exit gate's garrison, and using an ally's gate costs the ally nothing. Dropping onto a friendly gate itself delivers what is left after the loss and the toll into its garrison, which is how super-probes move between your own gates or to an ally. A Warp Gate needs a base of at least level ${b.launchStepSlots[1]}, an Anchor one of level ${b.launchStepSlots[2]}.</p>
<p>A base that was already standing where a new galaxy formed does not count as inside it. Launches from such a base into that galaxy, by Shipyard or Warp Gate jump, pay the galaxy's border toll like any launch from outside, so they are refused while the galaxy is in its grace period. A base raised inside an existing galaxy counts as inside it.</p>
<p>Bases raised before modules existed keep the earlier rules, with energy set by level and a radius equal to the level, until their owner builds the first module. That switches the base to the module rules with every slot empty, and the Build panel says so.</p>
<h2>On the map</h2>
<p>Each module line is drawn on its own side of the base's hexagon as simple blocks, one per step built: energy on the left and right corners, radius on top, launch underneath (the Warp Gate adds a ring under it) and defence on the four slanted edges. A base with nothing built, or one still on the earlier rules, is a bare hexagon. A row of ten small squares under the super-probe count shows its slots: filled squares are used slots, outlined ones are free, and faint ones are slots above its current level. A dormant or neutral base keeps its dashed outline and dimmed modules.</p>
<p>On the zoomed-out map a base is a filled hexagon, or a hollow one when it is dormant or neutral.</p>
<h2>Upgrading</h2>
<p>A level costs <b>100 &times; level&sup2; super-probes</b>, taken from the base's own garrison: ${b.baseUpgradeFirstStep} for the first, ${b.baseUpgradeLastStep} for the last, ${b.baseUpgradeTotal} for the whole climb, or about <b>${b.baseFinishedProbes} probes</b>. Each level adds one module slot. Modules cost nothing to build.</p>
<h2>Running out</h2>
<p>When a base's super-probes run out it goes dormant again. It keeps its level and everything built on it, and resupply already in flight still arrives. An empty base is easy to take, so keep it supplied. Once it has been empty for <b>${b.baseDormantExpiryHours} hours</b> it is removed and you get a log entry; supplying it restarts the clock.</p>
<p><b>Abandon</b> in the base's ring menu asks for confirmation. An empty base frees your dormant-base slot at once and is removed, and its cell is free again. A supplied base turns neutral: you lose its super-probes, it pays nobody, and it is removed when it runs dry. A base that swarms are flying at stays on its cell, empty and neutral, until they arrive; the first to land takes it with its super-probes, and once nothing is flying at it any more it is removed.</p>
<p>If you restart, your bases are released. A base nobody owns runs down and disappears once it is empty.</p>
<h2>Feeding one</h2>
<p>Send probes at it from a planet, the same way you reinforce anything else; they convert at ${b.superProbeCost} probes per super-probe on arrival. Point a planet's relay at it and that planet keeps it supplied.</p>
<h2>Base relays</h2>
<p>Any supplied base can send super-probes to one of your bases or to a clan ally's, by hand or on a relay. Drag from the base onto the target base; the send dial opens, and its <b>Repeat</b> button sets a relay that fires whenever the garrison builds up to the threshold you choose. No Shipyard is needed. The swarm travels like a Shipyard launch, at rim speed in the void and paying border tolls, and Express applies. A relay is cleared when the base is captured or given away. Reaching a sun or a black hole still takes a Shipyard.</p>`,
    related: ["planets", "suns", "attacking", "energy-and-tech", "automation"],
  },
  {
    page: "suns",
    slug: "suns",
    nav: "Suns",
    title: "Suns & Super-Probes" + SUFFIX,
    description:
      "Suns are energy-generating objectives in Swarm MMO. Capture them with super-probes, defend them, and relay reinforcements between them.",
    heading: "Suns",
    lead: "Suns produce the energy that pays for tech. They are drawn as a filled disc in their owner's colour with rays around it; the faint tinted circle with a dashed edge around one is its radius, which only the Command Center's location filters use.",
    body: `
<h2>Taking a sun</h2>
<p>Drag from one of your planets to a sun and choose how many probes to send. Every <b>${b.superProbeCost} probes becomes 1 super-probe</b> on arrival, and the send is trimmed to a whole number of them, so an attack needs at least ${b.superProbeCost} probes. The super-probes fight the sun's garrison; win and the sun is yours, along with its energy income.</p>
<p>Two things move that price. The <a href="/wiki/energy-and-tech">Conversion</a> tech makes a super-probe cheaper. Attacking across a galaxy border makes it dearer, up to ${b.superProbeCostFirstDayOpen} probes right after the border opens (see <a href="/wiki/attacking">Attacking &amp; Capture</a>).</p>
<h2>Holding one</h2>
<p>Suns make no super-probes of their own, so a sun's garrison is only ever what you sent it. Every attack wears it down, and a contested sun changes hands after repeated attacks. Taking one always needs more super-probes than it holds, whatever your <a href="/wiki/energy-and-tech">Assault</a> level: a sun fights without tech on either side.</p>
<h2>Sun swarms</h2>
<p>Drag from one of your suns to another to relay super-probes between them, which is how you keep a front supplied. They travel like ordinary swarms, at a speed set by where the source sun sits in its galaxy, and they fight on arrival. Aimed across a border they pay the same toll everything else does.</p>`,
    related: ["energy-and-tech", "black-holes", "prestige", "attacking", "notifications"],
  },
  {
    page: "black-holes",
    slug: "black-holes",
    nav: "Black Holes",
    title: "Black Holes & Prestige" + SUFFIX,
    description:
      "The black hole at a galaxy's core is Swarm MMO's endgame. Conquer every sun in the galaxy, stockpile megaprobes, then collapse it for permanent prestige.",
    heading: "Black Holes & Prestige",
    lead: "At the center of every galaxy sits a black hole. Collapsing one is the endgame, and it destroys the galaxy you conquered to reach it.",
    body: `
<p>A black hole is drawn as a black disc with a coloured ring, with dashed rings falling inward around it, and it stays visible however far you zoom out. It starts neutral and holds a garrison of <b>megaprobes</b>. If you own it, naming it (see <a href="/wiki/cosmetics">Credits &amp; Cosmetics</a>) also names its galaxy, shown on the galaxy's disk at the most zoomed-out view.</p>
<p>While nothing from outside can be launched into its galaxy, the time remaining shows under the garrison count, and the galaxy is ringed even zoomed out far enough that individual bodies stop being drawn. That lasts ${b.gracePeriodDays} days for a galaxy that starts out shielded; after it, the same spot shows the current border toll instead, falling to 0% as the galaxy ages (see <a href="/wiki/attacking">Attacking &amp; Capture</a>). A galaxy created with no border has neither the ring nor the countdown, and its label starts on the wait for instability. A shielded galaxy's black hole also has a dashed cyan ring around it at a distance.</p>
<p>Once the toll reaches 0% the label counts down to instability, and after that to the moment the garrison runs out. That last one is amber, and an unstable galaxy is ringed in amber at the most zoomed-out view. Whichever of the three the label is showing, it also sits in the middle of the galaxy's disk at that zoom, where the black hole itself is no longer drawn. An unstable black hole turns amber, its rings fall faster, and its edge ring breaks into pieces. When a galaxy collapses, the rings rush in and the black hole closes; a winning collapse sends one white ring out.</p>
<h2>Attacking</h2>
<p>Only suns and bases with a <a href="/wiki/bases">Shipyard</a> can attack a black hole. Drag from one of your <b>suns</b> or Shipyards and every <b>${b.megaProbeCost} super-probes becomes 1 megaprobe</b> on arrival, so an attack needs at least ${b.megaProbeCost} super-probes. Beat the garrison and the black hole is yours.</p>
<p>You can attack a black hole in any galaxy, including from another one, where the border toll raises the minimum to up to <b>${b.megaProbeCostFirstDayOpen} super-probes</b> right after the border opens.</p>
<h2>Collapsing</h2>
<p>A collapse needs three things at once:</p>
<ul>
<li>You own the black hole.</li>
<li><b>${b.collapseThreshold} megaprobes</b> are garrisoned on it, which is ${b.collapseThresholdSuperProbes} super-probes or ${b.collapseThresholdProbes} probes. Megaprobes come only from super-probes sent from a sun or a Shipyard, converted ${b.megaProbeCost} to 1 on arrival. Every enemy attack wears the garrison down.</li>
<li>You and your clan allies hold <b>${b.collapseSunControlPct}% of the galaxy's suns</b>. Suns owned by other players and neutral suns count against you.</li>
</ul>
<p>The black hole's menu lists these requirements and how close you are to each. Any player who opens it sees them, not only the owner. Once all three hold, choose <b>Collapse</b>; confirming needs the <b>I understand this cannot be undone</b> box ticked.</p>
<h2>What a collapse pays</h2>
<p>One <a href="/wiki/prestige">prestige</a> level, and nothing else: no energy, no credits. Each level adds 1 energy per minute to every sun you own, anywhere in the universe, permanently. Every clan ally who holds at least one sun in the galaxy gains a level as well, one each however many suns they held. Prestige survives a restart or an elimination.</p>
<h2>What a collapse destroys</h2>
<p>The whole galaxy: every planet with its name and automations, its meteorites, every sun, and the black hole itself together with its garrison of ${b.collapseThreshold} or more megaprobes. Automations elsewhere that aim at a body in the galaxy are removed too. Since you had to conquer the galaxy to qualify, most of it is yours, and your income drops until you have rebuilt. Tech, energy, credits, clans and prestige are untouched.</p>
<h2>Instability</h2>
<p>${b.instabilityDays} days after a galaxy is created, its black hole turns <b>unstable</b> and starts eating its own garrison: ${b.consumptionStartPerDay} megaprobe a day at first, doubling every day after that.</p>
<table>
<thead><tr><th>Days unstable</th><th>Megaprobes per day</th><th>Probes per day</th><th>Eaten so far</th></tr></thead>
<tbody>
${b.blackHoleConsumption.map((row) => `<tr><td>${row.days}</td><td>${row.ratePerDay}</td><td>${row.rateProbes}</td><td>${row.total}</td></tr>`).join("\n")}
</tbody>
</table>
<p>One megaprobe is ${b.probesPerMegaprobe} probes, two conversions deep, so the probes column is the one that compares against what your planets make.</p>
<p>If the garrison reaches 0, the galaxy collapses exactly as a player-triggered collapse does, every planet and sun in it destroyed, except nobody gains a prestige level.</p>
<p>The black hole has to be yours to feed: a hostile arrival subtracts from the garrison instead of adding to it. Holding a galaxy means holding its black hole.</p>
<p>Click a black hole you own and the menu names the time its garrison has left, the next megaprobes to come off it and when, and what the coming day takes, which is what a feed has to match to hold the garrison level.</p>
<p>A galaxy nobody garrisons is gone at day ${b.instabilityDays}. One that is held lasts about a month, and holding more of it buys very little extra: the rate doubles daily, so quadrupling what you produce moves the day it falls by about two. Every planet in the disk at max level reaches day ${b.fullDiskLifetimeDays}.</p>
<p>A collapse-ready stockpile of ${b.collapseThreshold} megaprobes buys about ${b.collapseThresholdDaysAtOnset} days of survival on its own, with nothing else feeding it.</p>
<p>New galaxies spawn as the existing ones fill up, and a galaxy that ends either way frees its space.</p>
<p>A galaxy created with no border ages on the same clock as any other, so it turns unstable at day ${b.instabilityDays} too. When it goes, another open galaxy takes its place.</p>`,
    related: ["prestige", "suns", "energy-and-tech", "clans", "notifications"],
  },
  {
    page: "prestige",
    slug: "prestige",
    nav: "Prestige",
    title: "Prestige: Permanent Energy from Collapses" + SUFFIX,
    description:
      "How prestige works in Swarm MMO: every galaxy your clan collapses adds 1 energy per minute to every sun you own, anywhere, permanently.",
    heading: "Prestige",
    lead: "Prestige is everything a galaxy collapse pays. It raises the energy every sun you own produces, permanently and everywhere.",
    body: `
<p>You gain one prestige level each time you collapse a <a href="/wiki/black-holes">black hole</a>, or a clan ally collapses one in a galaxy where you hold a sun. A sun then produces <b>1 + your prestige level</b> energy per minute for you: 1 before your first collapse, 2 after it, 3 after the second. There is no cap, and the bonus covers every sun you hold, not only the ones in the galaxy that collapsed.</p>
<table>
<thead><tr><th>Prestige</th><th>Energy per sun per minute</th><th>Income from ${b.prestigeSampleSuns} suns</th></tr></thead>
<tbody>
${b.prestigeIncome.map((row) => `<tr><td>${row.level}</td><td>${row.perSun}</td><td>${row.income} / min</td></tr>`).join("\n")}
</tbody>
</table>
<h2>Earning a level</h2>
<p>A collapse needs you to own the black hole with <b>${b.collapseThreshold} megaprobes</b> garrisoned there, and ${b.collapseSunControlPct}% of the galaxy's suns held by you or a clan ally. <a href="/wiki/black-holes">Black Holes</a> lists all three conditions. You gain the level whether or not you owned a sun there yourself, since the black hole was yours.</p>
<h2>What a collapse costs</h2>
<p>The collapse deletes the galaxy: every planet and sun in it, yours included, along with their automations, and the black hole with its garrison. Holdings in other galaxies are untouched, and nobody is removed from the game. If it leaves you with nothing at all, a popup offers <b>Restart</b> for a fresh home system. Rebuild instead from what you hold elsewhere, or restart any time from the account panel.</p>
<p>A galaxy can also collapse on its own: ${b.instabilityDays} days after it is created, its black hole turns unstable and starts eating its own garrison. If that garrison runs out, the galaxy collapses the same way, but nobody is paid. Holding a galaxy past day ${b.instabilityDays} means feeding its black hole (see <a href="/wiki/black-holes">Black Holes</a>).</p>
<p>Prestige, your energy balance, tech levels, credits and skins live on your account and survive a collapse either way.</p>
<p>Whether you come out ahead depends on how many of your suns were in that galaxy. At prestige 0 the rate goes from 1 to 2, so losing up to <b>half</b> your suns still leaves you earning more than before. At prestige 1 the break-even is a third, at prestige 2 a quarter, and it keeps tightening. Probe production takes the harder hit, because only re-expansion brings the planets back.</p>
<h2>Why later levels are still worth it</h2>
<p>Each level adds the same flat 1 energy per sun, so the first collapse doubles your rate and the tenth adds 10%. What keeps the later ones worth taking is the tech tree: a single upgrade run to level ${b.maxTechLevel} costs ${b.techRunTotal} energy (see <a href="/wiki/energy-and-tech">Energy &amp; Tech</a>).</p>
<h2>Prestige in a clan</h2>
<p>Allied suns count toward the sun requirement, so a <a href="/wiki/clans">clan</a> can conquer a galaxy together, and the level is paid out the same way: everyone who holds a sun in the galaxy when it collapses gains one, plus whoever owned the black hole. A member who held nothing there gains nothing. Spreading the clan's suns across the galaxy is therefore worth more than concentrating them.</p>
<h2>Where you see it</h2>
<p>Your own level and the rate it gives you are in the <b>Tech</b> panel next to your energy balance. Another player's card shows <b>Galaxies collapsed</b> once they have one. The collapse confirmation spells out the before and after rate.</p>`,
    related: ["black-holes", "energy-and-tech", "clans", "suns"],
  },
  {
    page: "energy-and-tech",
    slug: "energy-and-tech",
    nav: "Energy & Tech",
    title: "Energy & Tech Tree" + SUFFIX,
    description:
      "Energy is Swarm MMO's research currency, earned from suns and bases. Spend it in one tech tree: probe techs, base techs and field effects around your bases.",
    heading: "Energy & Tech Tree",
    body: `
<h2>Energy</h2>
<p>Suns are the main source of energy: every sun you own adds <b>1 energy per minute</b> to your balance, shown in the <b>Tech</b> panel. Collapsing a galaxy's <a href="/wiki/black-holes">black hole</a> pays no energy directly, it permanently raises that rate by one per sun instead (see <a href="/wiki/prestige">Prestige</a>). Energy is never shared inside a clan.</p>
<p>A <a href="/wiki/bases">base</a> with an energy module is the other source of energy, paying a fixed rate per minute while it is supplied instead of a prestige rate. <b>Refining</b> raises what your bases pay.</p>
<h2>The tree</h2>
<p>The <b>Tech</b> panel is one tree that starts at Construction. Four chains lead off it, each with two probe techs followed by a base tech. Deeper in the tree, each base tech opens eight <b>field effects</b> and the later steps of the base module lines. Every tech runs to <b>level ${b.maxTechLevel}</b>, and you can own all of them: nothing excludes anything else. Drag the tree to move it; pinch, ctrl + scroll or the - and + buttons zoom. Plain scroll scrolls the page.</p>
<table>
<thead><tr><th>First probe tech</th><th>Second probe tech</th><th>Base tech</th></tr></thead>
<tbody>
<tr><td>Conversion</td><td>Terraforming</td><td>Refining</td></tr>
<tr><td>Assault</td><td>Salvage</td><td>Bombard</td></tr>
<tr><td>Defense</td><td>Toughness</td><td>Ramparts</td></tr>
<tr><td>Velocity</td><td>Navigation</td><td>Express</td></tr>
</tbody>
</table>
<p>The first level of a tech needs its parent at a minimum level. The first tech of each chain needs <b>Construction ${b.techNeedStart}</b>, every later tech in a chain needs <b>level ${b.techNeedStep}</b> in the one before it, and a field effect needs <b>level ${b.techNeedField}</b> in the tech it hangs from: the second probe tech of its chain for a helper, the base tech for a hinderer. Once you own a level, the tech stays open whatever else you spend.</p>
<h2>Probe techs</h2>
<p>Probe techs work on all your planets and swarms, wherever they are. A sun's or base's radius plays no part, and an ally's sun or base gives you nothing. The values are small: Velocity, Construction, Defense and Assault reach &times;${b.techMaxMult.velocity} at level ${b.maxTechLevel}, the others ${b.techMaxPct.toughness}%. Bases and suns fight without probe tech, on either side.</p>
<ul>
<li><b>Construction (+${b.techConstructionPct}%/lvl):</b> your planets produce probes faster.</li>
<li><b>Velocity (+${b.techVelocityPct}%/lvl):</b> your swarms travel faster, whether launched from a planet or from a sun.</li>
<li><b>Defense (+${b.techDefencePct}%/lvl):</b> when your planet is attacked, its garrison counts for more. An attacker's <a href="/wiki/attacking">send dial</a> reads your level and marks the higher requirement, so this buys you probes rather than surprise.</li>
<li><b>Assault (+${b.techAssaultPct}%/lvl):</b> probes count for more when your swarm attacks a planet or a meteorite. The same <a href="/wiki/attacking">send dial</a> reads your level and marks the lower requirement. Assault and Defense at the same level cancel exactly. A sun's garrison fights without tech on either side, so taking one always needs more than its full garrison.</li>
<li><b>Toughness (${b.techToughnessPct}%/lvl):</b> when your planet holds off an attack, that share of the probes it would have lost survive. Against a wave of separate swarms it compounds.</li>
<li><b>Salvage (${b.techSalvagePct}%/lvl):</b> when your swarm takes a planet, that share of the probes it spent breaking the garrison joins the new one. Toughness for the attacker, and it fires on every capture rather than only when you are attacked.</li>
<li><b>Navigation (${b.techNavigationPct}%/lvl):</b> your swarms lose that much less crossing into another galaxy. A galaxy still inside its grace period is closed rather than expensive, and no level opens it.</li>
<li><b>Terraforming (${b.techTerraformingPct}%/lvl):</b> your planets pay that much less for their next level, so at level ${b.maxTechLevel} a level-1 planet costs ${b.upgradeToLevel2AtMaxTerraforming} probes instead of ${b.upgradeToLevel2}. Automations wait for the discounted price too.</li>
<li><b>Conversion (${b.techConversionPct}%/lvl):</b> super-probes cost less to convert, so at level ${b.maxTechLevel} one costs ${b.superProbeCostAtMaxConversion} probes instead of ${b.superProbeCost}. Automations keep the full price.</li>
</ul>
<h2>Base techs</h2>
<p>The last tech of each chain works on your bases only, and each adds ${b.techRefiningPct}% per level, &times;${b.techMaxMult.refining} at level ${b.maxTechLevel}.</p>
<ul>
<li><b>Refining:</b> your bases pay that much more energy.</li>
<li><b>Bombard:</b> swarms launched from your bases count for more in combat.</li>
<li><b>Ramparts:</b> your base garrisons count for more when defending, on top of the Defence line's multiplier.</li>
<li><b>Express:</b> swarms launched from your bases fly faster.</li>
</ul>
<h2>Field effects</h2>
<p>A field effect is built on one of your <a href="/wiki/bases">bases</a> and acts inside its radius. It needs a supplied base with a Radius step, enough free slots (${b.fieldHelperSlots} for a helper, ${b.fieldHinderSlots} for a hinderer) and at least level 1 of that field effect. It is permanent. The radius is what the Radius step reaches: ${b.radiusStepRadius[0]}, ${b.radiusStepRadius[1]} or ${b.radiusStepRadius[2]} grid units.</p>
<p>A helper acts on your own planets and swarms. A hinderer acts on players who are neither you nor your clan allies; neutral bodies are never affected. Habitat, Staging, Bunker and Accelerator are helpers, and Siphon, Breach, Shield and Interdictor are the hinderers that match them.</p>
<table>
<thead><tr><th>Field effect</th><th>Needs</th><th>Inside the radius</th></tr></thead>
<tbody>
<tr><td>Habitat</td><td>Terraforming ${b.techNeedField}</td><td>Your planets produce more</td></tr>
<tr><td>Siphon</td><td>Refining ${b.techNeedField}</td><td>Enemy planets produce less</td></tr>
<tr><td>Staging</td><td>Salvage ${b.techNeedField}</td><td>Swarms you launch from there attack harder</td></tr>
<tr><td>Breach</td><td>Bombard ${b.techNeedField}</td><td>Enemy garrisons defend less when you or your clan allies attack them</td></tr>
<tr><td>Bunker</td><td>Toughness ${b.techNeedField}</td><td>Your planets defend better</td></tr>
<tr><td>Shield</td><td>Ramparts ${b.techNeedField}</td><td>Enemy swarms landing there attack less</td></tr>
<tr><td>Accelerator</td><td>Navigation ${b.techNeedField}</td><td>Swarms you launch from there fly faster</td></tr>
<tr><td>Interdictor</td><td>Express ${b.techNeedField}</td><td>Enemy swarms aimed at a body there fly slower</td></tr>
</tbody>
</table>
<p>One base gives +${b.fieldEffectPct}% per level of the field effect, so &times;${b.fieldEffectMax} at level ${b.maxTechLevel}; a hinderer divides by the same figure. The level is its owner's. A dormant or neutral base does nothing.</p>
<p>Where the radii of several of your bases overlap, the strongest counts in full and each further base adds ${b.fieldStackNextPct}% of the one before it: the second ${b.fieldStackNextPct}% of its bonus, the third ${b.fieldStackThirdPct}%, and so on. A stack never adds up to more than ${b.fieldStackLimit} times its best base. A helper and a hinderer of equal strength on the same spot cancel.</p>
<h2>The combined limit</h2>
<p>Production, attack, defense and swarm speed each take a multiplier from probe techs and field effects together. That product is held between <b>&times;${b.techCapLo} and &times;${b.techCapHi}</b>. The Defence line's garrison multiplier and the base techs sit outside it.</p>
<h2>What a level costs</h2>
<p>A tech level costs <b>${b.techCostPerLevel} &times; the square of the level you are buying</b>, in energy, times a multiplier set by where the tech sits in the tree. At &times;1 that is ${b.techCostLevel1} to reach level 1, ${b.techCostLevel2} for level 2, ${b.techCostLevel3} for level 3, ${b.techCostLevel5} for level 5, and ${b.techCostMaxLevel} for level ${b.maxTechLevel}.</p>
<table>
<thead><tr><th>Tech</th><th>Multiplier</th><th>Level 1</th></tr></thead>
<tbody>
<tr><td>Construction</td><td>&times;${b.techTierCost[0].mult}</td><td>${b.techTierCost[0].level1}</td></tr>
<tr><td>Conversion, Assault, Defense, Velocity</td><td>&times;${b.techTierCost[1].mult}</td><td>${b.techTierCost[1].level1}</td></tr>
<tr><td>Terraforming, Salvage, Toughness, Navigation</td><td>&times;${b.techTierCost[2].mult}</td><td>${b.techTierCost[2].level1}</td></tr>
<tr><td>Refining, Bombard, Ramparts, Express</td><td>&times;${b.techTierCost[3].mult}</td><td>${b.techTierCost[3].level1}</td></tr>
<tr><td>Habitat, Staging, Bunker, Accelerator</td><td>&times;${b.techTierCost[4].mult}</td><td>${b.techTierCost[4].level1}</td></tr>
<tr><td>Siphon, Breach, Shield, Interdictor</td><td>&times;${b.techTierCost[5].mult}</td><td>${b.techTierCost[5].level1}</td></tr>
</tbody>
</table>
<p>Construction to level ${b.techNeedStart} costs ${b.techCostConstructionToStart} energy in total, and adding Conversion ${b.techNeedStart}, which opens the Refinery, brings it to ${b.techCostRefineryPath}. A &times;1 tech run all the way to level ${b.maxTechLevel} costs ${b.techRunTotal}, and the whole tree ${b.techTreeTotal}, so the deep end of the tree is a long-term goal for players with several collapses behind them. This is separate from the <a href="/wiki/planets">planet</a> upgrade cost, which is paid in probes.</p>
<h2>Research queue</h2>
<p>With the <a href="/wiki/command-center">Command Center</a> rented, the <b>Tech</b> panel can buy levels for you. <b>Add to queue</b> in a tech's details puts its next level at the end of the queue. Each entry is one level, the same tech can be queued several times, and the queue holds up to <b>${b.researchQueueMax}</b> levels. A tech that is still locked can be queued if an earlier entry unlocks it.</p>
<p>Entries are bought strictly in order, at the normal price of the level. The first entry waits until you have the energy for it, and nothing behind it skips ahead. Purchases happen once a minute, when suns pay their energy, and straight away when you change the queue while its first entry is affordable. Entries can be moved up or down, removed, or cleared all at once. Every level the queue buys writes a line to the Logs panel under the Command Center type.</p>
<p>While the Command Center rental has lapsed the queue pauses and keeps its entries; it carries on when you rent again, and clearing it needs no rental. Resetting the tech tree or refunding a tech clears the queue.</p>
<h2>Base modules in the tree</h2>
<p>The steps of the base module lines open in the same tree, free of charge, as their tech levels are reached: the first step of a line at level ${b.techNeedStart} of its chain's first tech, the second at ${b.techNeedStep} of the second tech, the third at ${b.techNeedThird} of the base tech. <a href="/wiki/bases">Bases</a> has the full list. A module only works while its owner has reached the level that opens it.</p>`,
    related: ["suns", "prestige", "black-holes", "cosmetics"],
  },
  {
    page: "clans",
    slug: "clans",
    nav: "Clans",
    title: "Clans & Alliances" + SUFFIX,
    description:
      "Form or join a clan in Swarm MMO. Clan members reinforce each other's planets instead of attacking, and their suns count toward a galaxy collapse.",
    heading: "Clans",
    body: `
<p>Start a clan from the clan panel, or accept an invite from another player. Founding or joining a clan needs a verified email; a guest account cannot. Clan members count as <b>allies</b>, so swarms sent to their planets reinforce them rather than attack. You can be in one clan at a time. A clan holds up to <b>${b.clanMaxMembers} members</b>, the founder included, and its name can be up to ${b.clanNameMax} characters; two clans cannot share a name, whatever the capitalisation. Invites do not count toward the limit, but accepting one fails once the clan is full. The founder and any leaders they appoint can send and withdraw invites; only the founder can kick members, change roles or disband, and the founder cannot leave without disbanding. Leaving a clan, kicking a member and disbanding one all ask for confirmation first; disbanding also needs the <b>I understand this cannot be undone</b> box ticked. Clan chat is in the clan panel, under the clan's name, and only appears while you are in a clan.</p>
<p>Energy is not pooled. Your balance, <a href="/wiki/energy-and-tech">tech levels</a> and prestige stay on your own account when you join or leave, and joining pays you no energy. An ally's levels never apply to you. What a clan changes is where your bases can send: a base relay can target a clan ally's base, and your hinderer field effects leave allied planets and swarms alone.</p>
<p>Collapsing a galaxy's <a href="/wiki/black-holes">black hole</a> requires holding <b>${b.collapseSunControlPct}% of the galaxy's suns</b>, and suns held by your clanmates count toward that. A clan takes a galaxy much faster than a solo player, and a contested galaxy is hard to take any other way.</p>
<p>The <a href="/wiki/prestige">prestige</a> level a collapse grants goes to every member who holds a sun in that galaxy, and to the member who owned the black hole. A member who holds nothing there gains nothing, so it is worth each member taking a sun of their own rather than letting one of them hold all of them.</p>
<p>A clan member can put a <b>marker</b> on any planet, sun, base or black hole, their own or not: Attack, Defend or Supply. It shows as a coloured flag with its label on that body for every member of the clan, at every zoom, and stays up for ${b.clanMarkerMinutes} minutes. A body carries one marker per clan, and a new one replaces it. Each member can have ${b.clanMarkerMax} up at once; replacing your own does not count. You clear your own markers, and the clan leader can clear any of them. The other members get a log entry and a notification when one goes up, and the clan panel lists the active markers. Players outside the clan see nothing.</p>
<p>A planet's relay automation can target any base, a clan ally's included.</p>
<p>Clans can sign <b>non-aggression pacts</b>, managed in the <b>Non-aggression pacts</b> section of the clan panel. The founder and the leaders can offer a pact to another clan by typing its name, accept an offer made to their clan, decline or withdraw an offer, and cancel a pact. While a pact is in force, members of the two clans cannot send probes at each other's planets, suns, bases, meteorites or black holes, whether to attack or to reinforce. The map refuses such a send with a notice, and relays aimed at a partner's body are removed. A swarm that arrives at a body held by a pact partner, because the target changed hands while the swarm was flying, is lost, and both players get a log entry. A pact cannot be offered or accepted while either clan has a swarm on its way to a body of the other. This includes swarms to or from former members who are still bound by the pact, so a new pact never destroys a swarm already in flight. The Command Center skips such targets too. Offers are logged only for the clan that receives them.</p>
<p>Either clan can cancel a pact at any time, but it keeps binding both clans for ${b.clanNapNoticeHours} hours after the cancel. During those hours either clan can offer to renew it, and the other can accept, which restores it. Joining a clan puts you under its pacts immediately. You cannot join while a swarm is flying in either direction between you and anyone covered by those pacts, including pacts being cancelled and former members still bound after leaving. Other attacks do not matter, and the invite stays open after a refused join. A player who leaves a clan, is kicked or whose clan is disbanded stays bound by its pacts, in both directions, for ${b.clanNapNoticeHours} hours, or until the pact ends if that is sooner. Rejoining does not erase this. A pact does not make the clans allies: field effects, collapse sun control and Warp Gates are unchanged, and only attacking and reinforcing are blocked. If a clan is disbanded, the other clan gets a log entry at once.</p>`,
    related: ["black-holes", "prestige", "strategy", "energy-and-tech", "notifications"],
  },
  {
    page: "strategy",
    slug: "strategy",
    nav: "Strategy & Maps",
    title: "Multi-Select & Map Reading" + SUFFIX,
    description:
      "Command many planets at once with multi-select, and read the map's colours, lines and counters to spot threats and idle planets in Swarm MMO.",
    heading: "Strategy & Maps",
    body: `
<h2>Multi-select</h2>
<p>You can command several of your planets at once. There are two ways to build a selection:</p>
<ul>
<li>Click one of your planets, suns, black holes or bases and pick <b>Select</b>, then repeat on more of them.</li>
<li>Switch on <b>Select</b> in the bottom-right corner (or press <b>B</b>) and drag across your planets. A bar reads "Drag across your planets to select them"; a box replaces the selection, and the <b>Add to selection</b> switch on the bar, or Shift on a keyboard, extends it instead. <b>Done</b> or the Select button turns the mode off. <b>Ctrl-drag</b> draws a box without switching the mode on. A box picks your planets first; if it holds none of yours, it picks your suns, or your black holes if it holds none of those either. It never picks bases.</li>
</ul>
<p>The readout at the bottom of the map shows how many are selected, and <b>Clear</b> empties the selection; double-clicking empty space or pressing <b>Escape</b> does the same. While a selection is live, hovering a body draws a line to it from every selected source, with what would arrive and how long it would take.</p>
<p>Click a planet or a sun to attack it from <b>all</b> selected planets or suns at once. The percentage you pick is sent from each one. Press <b>Repeat</b> on the dial to set <b>attack automation</b> for the whole group instead. With bases selected, click a sun, a black hole or a friendly gate to open the send dial for them. The selection stays after you send, so you can pick the next target and attack again right away. A send of fewer than ${b.attackThresholdMin} probes from a planet, fewer than ${b.thresholdMin} super-probes from a sun at a black hole or fewer than ${b.sunSmallSendThreshold} at another sun is a small swarm. Every small swarm you send, from the dial, from several bodies at once or from the Command Center, uses one point of an allowance of ${b.smallSwarmAllowance}, which refills by ${b.smallSwarmRegenPerSec} a second. Once it is used up, the remaining small swarms stay where they are and the rest of the send goes out. Larger swarms and joining a swarm already in flight never use it. Running out does not pause your account, but sending again and again while small swarms are held back does. Every second in which a send from the dial or from several bodies is held back uses one point of another allowance of ${b.heldSendBurst}, which refills by one point every ${b.heldSendRegenSec} seconds; sends from the Command Center do not count. Waiting a few seconds between sends that get held back never causes a pause.</p>
<p>The readout's buttons act on the whole selection. For planets: <b>Upgrade</b> raises the level of each one that can afford it, and <b>Auto-upgrade</b> toggles upgrade automation. <b>NoAuto</b> clears the attack automations of selected planets or the relays of selected suns. Only one kind is selected at a time; selecting a planet, sun or black hole clears the other two.</p>
<h2>Zoom levels</h2>
<p>Zooming out drops detail in three steps. First every body shrinks to a marker that keeps its shape: a dot for a planet, a diamond for a sun, a hexagon for a base, a small triangle for a meteorite, a black disc with a coloured ring for a black hole. Your idle planets are drawn hollow. Further out, only suns, black holes and meteorites are drawn, so a galaxy reads as a cluster of dots. Furthest out, a galaxy is a single disk in the colour of whoever holds its black hole, grey if it is still neutral. A collapsed galaxy leaves an empty patch of grid. The black hole's countdown moves to the middle of the disk. An arrow points from one galaxy to another, or from a galaxy to a base outside any galaxy, whenever a swarm is in flight between them. It is in the sender's colour and layered like the swarm lines below: attacks on you or your clan are strongest, fights between other players faint. Two players sending along the same path get an arrow each. If swarms are flying both ways, there are two arrows side by side, one for each direction. It does not show what the swarms carry or how many there are, and it appears and clears a short while after they leave or land.</p>
<h2>Holding a galaxy</h2>
<p>A galaxy you mean to keep needs a garrison on its black hole from day ${b.instabilityDays}, which is the same stockpile a rewarded collapse needs (see <a href="/wiki/black-holes">Black Holes</a>).</p>
<p>There is always at least one galaxy with room in it that you can reach from outside, so an established player never has to wait for a border to open to have a target (see <a href="/wiki/attacking">Attacking &amp; Capture</a>).</p>
<h2>Map</h2>
<p>There is one map. Bodies are tinted with their owner's colour. <b>Colour the map by relation</b> in the <b>Account</b> panel, beside <b>Colour vision</b>, recolours them by relation instead: blue for you, green for your clan, red for everyone else. It applies at every zoom. <b>Colour vision</b> switches these colours to a palette for red-green or blue-yellow colour blindness, or to high contrast.</p>
<p>Zoomed out, swarm lines are drawn unless <b>Lines</b> is set to <b>Hidden</b>, layered by how much they concern you: attacks on you or your clan are strongest and end in an arrowhead, then your own attacks with an arrowhead, then your supply, then automations (faint, with an arrow at the midpoint, shown only when <b>Lines</b> is set to show them), and fights between other players as faint hairlines.</p>
<p>Two buttons in the bottom-right corner appear when they have something to show. <b>Incoming</b>, with a count, moves the camera to the next body of yours or your clan's that is under attack, soonest first; hovering it shows when the first attack lands. <b>Idle</b>, with a count, moves it to the next of your planets with nothing to do. Each click goes to the next one in the list, and a button hides when its count is zero.</p>
<p>The <b>Lines</b> button in the bottom-right corner, shown at every zoom, cycles <b>Lines</b>, <b>Swarms</b> and <b>Hidden</b>. <b>Swarms</b> hides automation lines (standing attacks and sun relays) but keeps the lines of swarms in flight. <b>Hidden</b> removes every line, including those of attacks on you; a swarm in flight otherwise shows as its moving dots and probe count. The countdown rings on bodies under attack stay in every mode. The choice is remembered in your browser.</p>
<h2>Focus panel</h2>
<p>Focus, under Empire in the navigation, opens a panel rather than jumping the camera directly. <b>Quick focus</b> does what the button used to: centre on your largest holding, weighing a black hole heaviest, a sun or a base next (both hold super-probes), then a planet or a meteorite, and otherwise whichever has the most probes.</p>
<p>Your own outgoing attacks are drawn in your colour, not red.</p>
<p>Below it, tabs list every planet, sun, black hole and base you own, and every meteorite you hold, plus every probe movement you are part of: attacks and reinforcements you sent, probes moving between your own planets, and support or attacks arriving from someone else. Clicking a body centres the camera on it; clicking a movement centres on the probes at their current position, wherever they are along the line.</p>
<p>Each body tab can be filtered by id or name, by level range (planets and bases), by a minimum number of probes, by galaxy once you hold bodies in more than one, and by automation: auto-upgrade or auto-attack for a planet, relay for a sun. <b>Clear filters</b> resets all of it. The column headers, id, level, probes and distance from the middle of the view, sort the list, and pressing the sorted one again reverses the order; a line above the list reads how many bodies match, for example "12 of 40 planets". The filter and sort stay in place the next time you open the panel. Each row has a <b>Select</b> box that adds that body to your multi-selection; selecting one kind drops a selection of another. The box in the header row selects every body matching the current filters, on every page, and pressing it again deselects them all; it shows a partial mark when only some are selected.</p>
<p>Each planet, sun, black hole and base row has a star button left of its id. Starring a body marks it, pressing again removes the star, and <b>Starred only</b> in the filters keeps just the starred ones. Stars are saved on your account and only you see them. Meteorites cannot be starred.</p>`,
    related: ["controls", "automation", "attacking"],
  },
  {
    page: "automation",
    slug: "automation",
    nav: "Automation",
    title: "Automation: Attacks, Relays, Upgrades" + SUFFIX,
    description:
      "What Swarm MMO can automate: attacks, sun and base reinforcements and planet upgrades. Everything runs on the server, even while the game is closed.",
    heading: "Automation",
    body: `
<p>Automations run on the server, so they keep working while the game is closed.</p>
<p>A saved <a href="/wiki/command-center">Command Center</a> query can also run on its own on a timer or on an event.</p>
<h2>Attack automation</h2>
<p>A planet keeps sending its stockpile to a target whenever it builds up to a threshold you choose, anywhere from <b>${b.thresholdMin} to ${b.thresholdMax} probes</b>. The lowest you can set rises with the planet's own level, up to <b>${b.thresholdMinAtMaxLevel}</b> at level ${b.maxPlanetLevel}. Set one up by holding SPACE while dragging, or from the radial menu: press <b>Repeat</b> and the dial's send button becomes <b>Set</b>. Drag the ring to aim the threshold, then press Set to apply it, including the threshold the dial starts you on.</p>
<p>Pointed at a sun, the probes convert to super-probes on arrival like any other send. Pointed across a galaxy border, the relay pays the toll every time it fires, which raises its floor to up to <b>${b.thresholdMinFirstDayOpen}</b> right after the border opens.</p>
<p>A <a href="/wiki/meteorites">meteorite</a> cannot be an automation target, since it expires within the hour.</p>
<p>A <a href="/wiki/bases">base</a> is a valid relay target, an ally's too, which is how you keep one supplied.</p>
<p>Turning an automation off asks you to confirm, whether from the dial's <b>Repeat</b> button on a target that already has one or from the selection toolbar's <b>NoAuto</b>.</p>
<h2>Sun automation</h2>
<p>A sun forwards its garrison once it reaches a threshold you pick, to another sun or to a black hole. Aimed at a sun the dial runs from <b>${b.sunRelayThresholdMin} to ${b.thresholdMax} super-probes</b>. At the bottom of it the sun forwards as soon as it has anything, which is how you keep reinforcements moving toward a front; higher up it banks the garrison and sends it in one piece. Aimed at a black hole the dial starts at ${b.thresholdMin} instead, because super-probes convert to megaprobes on arrival.</p>
<p>Holding SPACE while dragging from a sun to another sun sets the lowest threshold it can take. Use the dial's <b>Repeat</b> and <b>Set</b> to pick a higher one.</p>
<p>A relay, planet or sun, cannot fire again sooner than <b>${b.automationMinFireIntervalSeconds} seconds</b> after its last firing. Clearing a relay and setting it again does not reset the wait: one that fired less than that long ago still waits out the rest.</p>
<h2>Base automation</h2>
<p>Any supplied base can forward its garrison to one of your bases or a clan ally's once it reaches a threshold you pick. No Shipyard is needed. Drag from the base onto the target base and press <b>Repeat</b> on the send dial, then <b>Set</b>. Express applies to these swarms, and the relay is cleared when the base is captured or given away. A base relay cannot be aimed at a sun or a black hole.</p>
<h2>Upgrade automation</h2>
<p>A planet upgrades itself as soon as it has enough probes, so your empire keeps growing while you are away. It cannot be set on a meteorite, which can never be upgraded. A planet on Auto-upgrade can be topped up to its next level in one drag with <b>C</b> held, and the upgrade fires on arrival rather than waiting for the planet to produce the rest.</p>
<p>The defend send (<b>G</b>) sends nothing to a planet on Auto-upgrade or with a relay out of it, because either one spends the probes before they can defend. Switch it off first.</p>
<p>Auto-upgrade switches itself off once a planet reaches level ${b.maxPlanetLevel}: there is nothing left to buy.</p>
<p>Automation is cleared when a body is conquered. The new owner sets their own.</p>
<p>A relay aimed at a pact partner's body is removed the next time it would fire (see <a href="/wiki/clans">Clans</a>). A relay cannot be set on a pact partner's body.</p>
<p>A moderator can reset all of a player's automations (see <a href="/wiki/moderation">Moderation</a>).</p>
<h2>Research queue</h2>
<p>With the <a href="/wiki/command-center">Command Center</a> rented, tech levels can be automated too: a queue of up to <b>${b.researchQueueMax}</b> levels is bought in order on the server, whether the game is open or not. See <a href="/wiki/energy-and-tech">Energy &amp; Tech Tree</a>.</p>
<h2>Action bursts are throttled</h2>
<p>The server limits how many actions one account may fire in quick succession. Playing normally never reaches the limit; scripted traffic does. Trip it and actions are refused for a few seconds, with a countdown at the bottom of the map. Using up the allowance for held small-swarm sends pauses all actions on a ladder of its own: ${b.heldSendLockout1Secs} seconds, ${b.heldSendLockout2Minutes} minutes, ${b.heldSendLockout3Hours} hour, then ${b.heldSendLockout4Hours} hours for every further one. If that happens ${b.heldSendReportTrips} times within ${b.heldSendDecayHours} hours, the account is reported to the moderators automatically and has to pass the browser check again.</p>
<p>Selecting a group and acting on it counts as one action, not one per body, so selecting a hundred planets in Select mode costs the same as a single click. Automations cost nothing at all.</p>
<h2>Browser check</h2>
<p>Creating an account and acting in the game both need a recent check that a browser is doing it. The check runs in the background and you will normally never see it.</p>
<p>Now and then it asks for a click. A box appears in the middle of the screen; confirm it and play continues where it left off.</p>
<p>Automations and production are never checked. They run on the server, so a planet keeps upgrading itself and a relay keeps firing while you are away, however long ago your last check was.</p>
<p>If a script blocker stops the check from finishing, your actions are refused. Allow challenges.cloudflare.com and reload.</p>`,
    related: ["planets", "strategy", "controls", "meteorites"],
  },
  {
    page: "controls",
    slug: "controls",
    nav: "Controls",
    title: "Controls, Keyboard Shortcuts and Touch" + SUFFIX,
    description:
      "Swarm MMO controls: drag to send probes, hold 1-9 for a quick-send percentage, C to send exactly enough, G to defend, B for Select mode, plus touch gestures.",
    heading: "Controls & Shortcuts",
    body: `
<p>Press <b>?</b> outside a text field for this same list in-game, titled <b>Keyboard and mouse</b>; it is also the Keyboard tab of the in-game <b>Help</b> panel. The tips card links to it too.</p>
<h2>Navigation and Help</h2>
<p>A resource bar at the top left shows your credits, the probes on all your planets with the <b>+N/min</b> they make, and the planets you own. The navigation has five entries: <b>Empire</b> (Focus, plus Command Center and Tech once the tutorial is done), <b>Logs</b>, <b>Social</b> (Chat, plus Clan once the tutorial is done), <b>Ranks</b> and <b>Help</b>. Account, and Customize after the tutorial, sit behind your avatar. A panel shows the other members of its group as tabs at the top.</p>
<p>On a phone held upright the resources and next goal sit at the top and the navigation is a bar along the bottom; panels open as a sheet from the bottom. Dragging the handle or header up expands the sheet to full height, dragging down returns it to normal height, and dragging further down closes it. Tapping the handle toggles full height. On a phone on its side the navigation is a rail down the right edge. On a tablet or desktop everything sits in one row at the top, and panels open in a column on the right.</p>
<p><b>Help</b> opens an in-game panel with the tabs Basics, Touch and Keyboard, a <b>Replay the HUD tour</b> button and a <b>Full guide</b> link that opens this wiki.</p>
<h2>Mouse and keyboard</h2>
<table>
<thead><tr><th>Input</th><th>Action</th></tr></thead>
<tbody>
<tr><td>Drag planet</td><td>Release on a target to open the <a href="/wiki/attacking">send dial</a> on it. Nothing is sent until Send or Enter</td></tr>
<tr><td>Send dial</td><td>Dragging on the ring only aims it; the dial opens on the send that takes the target, and locks on at 25%, 50%, 75%, 100%, and from one planet at the send that <a href="/wiki/attacking">takes the target</a>, or on a planet of your own, the send for its next level. Releasing off the ring puts the aim back where it was</td></tr>
<tr><td>Drag planet &rarr; sun</td><td>Attack sun (${b.superProbeCost} probes = 1 super-probe)</td></tr>
<tr><td>Drag planet &rarr; empty cell</td><td>Raise a <a href="/wiki/bases">base</a></td></tr>
<tr><td>Drag base with a Shipyard &rarr; sun or black hole</td><td>Opens the send dial, as from a sun</td></tr>
<tr><td>Drag base &rarr; friendly base</td><td>Opens the send dial; its <b>Repeat</b> button sets a base relay. Needs no Shipyard</td></tr>
<tr><td>Select base, click sun, black hole or friendly base</td><td>Opens the send dial without dragging</td></tr>
<tr><td>Drag in the Tech panel</td><td>Moves the <a href="/wiki/energy-and-tech">tech tree</a></td></tr>
<tr><td>Ctrl + scroll or the zoom buttons in the Tech panel</td><td>Zooms the tech tree; <b>Fit</b> shows all of it</td></tr>
<tr><td>Hold 1-9 + drag</td><td>Quick-send 10%-90%</td></tr>
<tr><td>Hold 0 + drag</td><td>Quick-send 100%</td></tr>
<tr><td>Hold C + drag</td><td>Send exactly enough to <a href="/wiki/attacking">take the target</a>, or on a planet of your own, exactly enough for its next level, without opening the dial</td></tr>
<tr><td>Hold G + drag</td><td>Onto your own planet under attack: send exactly enough to hold it against every hostile swarm on its way, without opening the dial</td></tr>
<tr><td>Hold SPACE + drag</td><td>Set attack automation</td></tr>
<tr><td>Send dial: 1-9, 0</td><td>Send 10%-90%, or all of it</td></tr>
<tr><td>Send dial: C</td><td>Send exactly enough to <a href="/wiki/attacking">take the target</a>, or on a planet of your own, exactly enough for its next level</td></tr>
<tr><td>Send dial: G</td><td>Send exactly enough to hold your own planet against the swarms on their way</td></tr>
<tr><td>Send dial: Enter</td><td>Send the amount the dial is set to</td></tr>
<tr><td>Send dial: Send button</td><td>Launch the aimed amount</td></tr>
<tr><td>Send dial: Repeat button</td><td>Switch the dial to setting attack automation; its send button becomes <b>Set</b></td></tr>
<tr><td>Send dial: Cancel button</td><td>Close the dial without sending</td></tr>
<tr><td>Send dial: Jump via</td><td>When launching from your own <a href="/wiki/bases">Warp Gate</a>, picks which supplied friendly gate the swarm jumps through; it starts on the gate closest to the target</td></tr>
<tr><td>Send dial: Set button</td><td>Apply the aimed threshold as the automation, including the threshold the dial opened on</td></tr>
<tr><td>Send dial: Arrow keys</td><td>Move the aim by 1% (a larger step while setting an automation threshold)</td></tr>
<tr><td>Send dial: Page Up / Page Down</td><td>Move the aim by 10%</td></tr>
<tr><td>Send dial: Home / End</td><td>Move the aim to 0% or 100%</td></tr>
<tr><td>Click own planet</td><td>Planet menu (upgrade / auto-upgrade / emote / rename / select), or the group send target with a selection live</td></tr>
<tr><td>Click own base</td><td>Base menu (build / upgrade / emote / rename / select / abandon)</td></tr>
<tr><td>Click a body that is not yours, as a clan member</td><td>Small ring with <b>Mark</b> and <b>Owner</b>. Owner opens the owner's player card</td></tr>
<tr><td>Mark (in a body's ring)</td><td>Opens the marker picker: <b>Attack</b>, <b>Defend</b> or <b>Supply</b>, and <b>Clear</b> where a marker of yours is up (the clan leader's Clear works on any of the clan's)</td></tr>
<tr><td>Select in menu</td><td>Add planet, sun or black hole to selection</td></tr>
<tr><td>Lines button</td><td>Cycles Lines (all), Swarms (automation lines hidden) and Hidden (no lines at all)</td></tr>
<tr><td>Select button, or B</td><td>Select mode: drag across your planets to select them. Both toggle it on and off; the bar's <b>Add to selection</b> switch keeps the current selection</td></tr>
<tr><td>Shift + box drag</td><td>Add the box to the selection instead of replacing it</td></tr>
<tr><td>Ctrl / Cmd + drag</td><td>Select without switching the mode on</td></tr>
<tr><td>Drag sun</td><td>Launch sun swarm</td></tr>
<tr><td>Drag sun &rarr; black hole</td><td>Attack black hole (${b.megaProbeCost} super-probes = 1 megaprobe)</td></tr>
<tr><td>Click own sun</td><td>Sun menu (emote / rename / select), or the group send target with a selection live</td></tr>
<tr><td>Click own black hole</td><td>Black hole menu (select, emote, rename, or collapse at ${b.collapseThreshold} megaprobes with ${b.collapseSunControlPct}% of the galaxy's suns held by you or an ally)</td></tr>
<tr><td>Click another player's black hole</td><td>Shows its collapse requirements; only the owner can collapse</td></tr>
<tr><td>Click own meteorite</td><td>Emote ring</td></tr>
<tr><td>Escape</td><td>Close whatever is open (dialog, panel, menu); then clear the selection; then turn off Select mode; then turn off map cursor mode</td></tr>
<tr><td>Double-click empty space</td><td>Clear the selection</td></tr>
<tr><td>WASD, or the arrow keys outside map cursor mode</td><td>Pan camera</td></tr>
<tr><td>Scroll / + / -</td><td>Zoom in / out</td></tr>
<tr><td>Drag empty space</td><td>Pan camera</td></tr>
<tr><td>Edge of screen</td><td>Pan while dragging a swarm</td></tr>
<tr><td>Focus button</td><td>Open the <a href="/wiki/strategy">Focus panel</a>: quick-jump to your largest holding, or browse and jump to any of your planets, suns, black holes, bases, meteorites, and probe movements in flight</td></tr>
<tr><td>F (outside a text field)</td><td>Open or close the <a href="/wiki/strategy">Focus panel</a></td></tr>
<tr><td>Record button, or V (outside a text field)</td><td>Open the Recording panel</td></tr>
</tbody>
</table>

<p>Large counts on the map and in the lists of the <a href="/wiki/strategy">Focus panel</a> and the <a href="/wiki/command-center">Command Center</a> are abbreviated, for example 12.4K, 3.1M or 5B. Smaller counts show in full, and so do the menus you open by clicking a body, the send dial included.</p>
<h2>Touch</h2>
<p>Every action is reachable with a finger. The modifier keys are not, so the send dial carries
what they do: drag from your planet to the target and release, and the dial opens on the target,
already set to the number that takes it, with <b>Cancel</b>, <b>Repeat</b> and <b>Send</b> buttons. Dragging on
the ring only aims it; press <b>Send</b> to launch it. On a phone the bar with the outcome is docked to the bottom of the screen. A drag that starts on a planet you do not own, before your first send, shows "A send starts on one of your planets".</p>
<table>
<thead><tr><th>Gesture</th><th>Action</th></tr></thead>
<tbody>
<tr><td>Tap a body</td><td>Your own: its menu. Anyone else's: the owner's player card, or for a clan member a ring with <b>Mark</b> and <b>Owner</b></td></tr>
<tr><td>Tap one of your own bodies, with a selection of the same kind live</td><td>Adds it to the selection, or removes it if it is already in (what Ctrl-click does on a mouse)</td></tr>
<tr><td>Tap anything else, with a selection live</td><td>Sends the selection there</td></tr>
<tr><td>Tap your own planet or sun, zoomed too far out to launch from it</td><td>Zooms in on it so you can launch (a mouse click does the same)</td></tr>
<tr><td>Hold a finger on a body, about half a second</td><td>Opens its menu if it is yours, or the owner's player card otherwise, even with a selection live. Your own planet's or sun's menu then has a <b>Reinforce</b> button that sends the selection to it</td></tr>
<tr><td>Drag from your own planet, sun or base</td><td>Launch a swarm; release on the target to open the send dial, or release a planet drag on an empty cell to <a href="/wiki/bases">raise a base</a>. Needs to be zoomed in far enough; zoomed out, the same drag pans the map instead, with a notice to zoom in</td></tr>
<tr><td>Tap your own planet, choose <b>Send</b>, then tap a target</td><td>Sends from that planet without dragging. The target can be an enemy or neutral planet, a sun, or another planet of your own, and tapping it opens the send dial. Tapping the source planet again, or double-tapping empty space, cancels</td></tr>
<tr><td>Release a drag just beside a body</td><td>Counts as released on it. A drag released on clearly empty space still offers to <a href="/wiki/bases">raise a base</a>. The drag still has to start on your planet</td></tr>
<tr><td>Cancel a drag</td><td>Release it back on the body it started from; on the dial, drag off the ring, or press <b>Cancel</b></td></tr>
<tr><td>Drag empty space</td><td>Pan camera</td></tr>
<tr><td>Double-tap empty space</td><td>Clear the selection, and cancel a pending <b>Send</b></td></tr>
<tr><td>Pinch</td><td>Zoom, anchored between your fingers. The finger left on the screen afterwards keeps panning. Bodies are easier to hit the further out you are. In the Tech panel, drag moves the <a href="/wiki/energy-and-tech">tech tree</a> and pinch zooms it</td></tr>
<tr><td>Drag from your own base onto a friendly base</td><td>Opens the send dial; <b>Repeat</b> sets a base relay</td></tr>
<tr><td>Dial <b>takes it</b> / <b>levels up</b> mark</td><td>Aims the send at exactly enough to take the target, or on a planet of your own, exactly enough for its next level (what holding C does); press <b>Send</b> to launch it</td></tr>
<tr><td>Dial <b>Repeat</b> button</td><td>Switches the dial to setting attack automation; its send button becomes <b>Set</b> (what holding SPACE does). A greyed-out Repeat, on the dial or in the selection toolbar's <b>NoAuto</b>, explains why when tapped</td></tr>
<tr><td>Select button</td><td>Tap to turn Select mode on or off. The <b>Add to selection</b> switch on its bar is Shift's job on a keyboard</td></tr>
</tbody>
</table>
<p>While dragging a launch, the readout is drawn above your finger rather than under it, and the
map scrolls if the drag nears the edge of the screen, except over the map buttons. On Android, a short vibration marks the start of a drag, a valid drop target arriving under
your finger, the dial locking onto a mark, and a send.</p>

<h2>Recording clips</h2>
<p>The <b>Record</b> button among the map's tool buttons, or <b>V</b> outside a text field, opens the Recording panel. There you pick the frame (portrait 9:16, landscape 16:9 or square), the length (15, 30 or 60 seconds), a camera mode, and whether <b>Captions</b> are on. <b>Record</b> starts the clip and closes the panel. While recording, everything outside the frame is darkened, and a chip at the top shows the elapsed time and a <b>Stop</b> button. The clip ends by itself at the chosen length and the panel reopens on it.</p>
<p>The clip holds the map, including its own markings such as routes and selection rings. The game's interface, the chip included, is not in it. The site name, swarm-mmo.com, sits in a corner. With Captions on, a line names what the camera is showing: the probe count of a swarm it follows, or "Black hole", "Meteorite" or "Neutral base".</p>
<p>Camera modes:</p>
<ul>
<li><b>Manual</b>: you move the camera.</li>
<li><b>Director</b>: the camera picks the moments itself. It goes to attacks about to land, the bigger ones first and your own and your clan's before others', to black holes that can be taken or are unstable, to meteorites, and to neutral bases. It only knows what the game has already loaded: what is near the view, the black holes, meteorites and bases of the whole map, and swarms sent by you or aimed at you. <b>My side</b> or <b>Everyone</b>, and the kinds of moments to show, can be set.</li>
<li><b>Selection</b>: holds on the selected planet or sun.</li>
<li><b>Next launch</b>: waits for your next swarm and follows it from launch to landing.</li>
<li><b>Landing soon</b>: lists the attacks in flight with their probe count and seconds to landing; tapping one follows it.</li>
<li><b>Camera move</b>: set a start view and an end view, pick 5, 10 or 20 seconds and press play; the camera moves smoothly from one to the other.</li>
</ul>
<p>Any pan, zoom or tap on the map takes the camera back from any of these modes. While recording, the camera glides to where you move it instead of jumping, and so do the director's cuts.</p>
<p><b>Keep the last minute</b> is a switch that records in the background. The <b>Clip</b> button on the chip then saves the last 30 to 60 seconds of what was shown.</p>
<p>The finished clip plays in the panel with <b>Share</b>, <b>Download</b> and <b>Discard</b>. Share opens the device's share sheet with the clip and your invite link, the same one as in the skins panel. Where the browser cannot share files, Share downloads the clip and copies the text with the invite link to the clipboard. Clips are MP4 where the browser supports it and WebM otherwise. They are made on your device and nothing is uploaded. Some browsers cannot record a canvas; the panel then says the browser cannot record the map.</p>

<h2>Panels</h2>
<p>Panels open in a column on the right, or as a sheet from the bottom on a phone held upright, and opening another panel switches straight to it. <b>Escape</b> closes whatever is on top: a dialog first, then a side panel, then an open radial menu; with nothing open it clears the selection, and pressing it again after that turns off Select mode.</p>
<p>The <b>Build</b> entry in your own base's menu opens the Build panel. It shows how many slots are used out of the base's total, the upkeep and the energy it pays, and one row per line with its steps, what the current step does and one button: <b>Build</b>, <b>Upgrade to</b> the next step, or <b>Complete</b> once the line is finished. A greyed-out button says why, whether the base needs more slots and which level that takes, or must be supplied first. Confirming a build asks once, since it cannot be undone.</p>
<h2>Chat and refusals</h2>
<p>Click a sender's name in chat to open their player card. One opened from the leaderboard, the clan panel or chat returns to that panel when you close it. Slurs and severe insults in global and clan chat are replaced with asterisks; ordinary swearing is not. You can send up to ${b.chatBurstMax} messages in a row, then one every ${b.chatRegenSeconds} seconds; global and clan chat share the same limit. Repeating your previous message within ${b.chatDuplicateSeconds} seconds is refused.</p>
<p>In global chat and in clan chat, a <b>Translate messages</b> switch, shown as a translate icon at the start of the message box to the left of where you type, is off by default. When on, other players' messages are translated into your interface language by your browser, on your device; nothing is sent to the game server. Each translated message says which language it came from, and <b>Show original</b> switches that message back. Your own messages and messages the browser cannot identify with confidence stay as written. The switch only appears in browsers with built-in translation, currently Chrome and Edge on desktop. The first time a language comes up, a <b>Download</b> button appears above the messages, naming the languages. One click fetches them, and those messages are translated once it finishes.</p>
<p>When the server refuses something you tried, such as a clan invite to someone already invited, a purchase, or a message, a notice appears at the bottom of the screen. A refused chat message is put back in the input.</p>
<h2>Installing as an app</h2>
<p>The download icon in the navigation installs SWARM on a device that supports it, opening full screen with no browser address bar. On a phone, a popup offers the same on every load; <b>Close</b> dismisses it for that load and <b>Don't show again</b> turns it off for good. During the tutorial the popup waits until the tutorial is finished. On iOS, where there is no one-tap install, both the icon and the popup instead explain adding it to your home screen from the Share menu.</p>

<h2>Colour vision</h2>
<p>The <b>Account</b> panel has a <b>Colour vision</b> setting, with a red-green or blue-yellow colour-blind palette and a high-contrast mode. It covers relation colours, player colours, the warning colour shared by meteorites, abandoned bases and comet timers, the grey used for neutral bodies, and the good and bad colours in panels and logs; in the colour-blind modes, logs are coloured only by bad, good or incoming, not by body type.</p>
<h2>Accessibility</h2>
<p>The game is playable by keyboard alone and works with a screen reader; <a href="/wiki/accessibility">Accessibility</a> walks through a first turn. The <a href="/wiki/strategy">Focus panel</a> is one way in. Press <b>F</b> outside a text field to open or close it. Tab first reaches a <b>Skip to the Focus panel</b> link, so you do not have to tab across the whole map to get there.</p>
<p>Each of your bodies in the panel's list has three buttons: <b>Actions</b> opens its menu, the same ring a tap opens on the map (upgrade, auto-upgrade, give, rename, select and so on); <b>Targets</b> lists the bodies it can send at, nearest first, each with its owner, level, garrison and distance, and how many probes take it or level it up; and <b>Select</b> adds it to the selection. Each target has its own <b>Send…</b> button, which opens the <a href="/wiki/attacking">send dial</a> on it; with a selection active, <b>Send…</b> sends the whole selection there instead. The target list only covers what has loaded on the map near the source, so opening it moves the camera there and the list fills in as the area loads.</p>
<p>The send dial and the radial menus both work from the keyboard. On the dial, arrow keys move the aim by 1% (a larger step while setting an automation threshold), Page Up and Page Down move it by 10%, Home and End jump to the ends, Tab reaches <b>Cancel</b>, <b>Repeat</b> and <b>Send</b>, and Enter sends what it is set to; digits and C still send at once. A screen reader reads it as a slider, with the percentage, how many probes it sends and how many arrive, and the travel time. On a radial menu, arrow keys move between its buttons, Enter presses the one with focus, and Escape closes it; a button's cost or requirement is read out along with it.</p>
<p>Dialogs and panels are announced when they open, and keyboard focus returns to where it was once they close. Refusals, a lost connection and the action rate limit are read out, along with new chat messages and new entries in the <a href="/wiki/notifications">Logs</a> panel: attacks, captures, losses, incoming swarms and clan events. The <b>Account</b> panel has a switch, <b>Read out game events for screen readers</b>, on by default.</p>
<h2>Keyboard and screen reader</h2>
<p>Map cursor mode steers the map itself from the keyboard, with each body read aloud as the cursor reaches it. Turn it on or off with <b>M</b> outside a text field, with the <b>Cursor</b> button in the map controls at the bottom right, or by pressing Tab to the map; the browser remembers whether it is on. In the mode, arrow keys step from body to body instead of moving the camera; WASD still pans it. Each step is read aloud, with direction, distance and the body, and also shown in a caption at the bottom of the map. The cursor itself is a white pulsing ring round the body. Clicking a body while the mode is on puts the cursor there.</p>
<table>
<thead><tr><th>Key</th><th>Action</th></tr></thead>
<tbody>
<tr><td>M (outside a text field), the Cursor button, or Tab to the map</td><td>Turn map cursor mode on or off</td></tr>
<tr><td>Arrow keys</td><td>Step to the nearest body in that direction and read it out, with direction and distance; with a selection live, also how long a send from it would take, or that the target is out of reach. With nothing loaded that way, says so and moves the view there so the next press can find what loads in</td></tr>
<tr><td>Shift + arrow keys</td><td>Step only to bodies with the same owner relation as the current one: yours, allied, enemy, or neutral</td></tr>
<tr><td>Page Up / Page Down</td><td>Step through your own bodies</td></tr>
<tr><td>Home</td><td>Jump to your strongest body</td></tr>
<tr><td>R</td><td>Read what lies within 60 grid units, by compass direction and by owner, with the nearest in each direction</td></tr>
<tr><td>L</td><td>Read where the cursor is: its galaxy and position in it, or in deep space the nearest galaxy edge, and your nearest own body</td></tr>
<tr><td>I</td><td>Read incoming hostile swarms, at the cursor's body if it is yours or otherwise at any of your bodies, soonest first</td></tr>
<tr><td>Space</td><td>Add the body under the cursor to the selection, or remove it</td></tr>
<tr><td>Enter</td><td>With a selection live, sends it to the body here, opening the send dial; without one, opens the body's own menu (yours) or the owner's player card</td></tr>
</tbody>
</table>`,
    related: ["strategy", "automation", "getting-started", "notifications"],
  },
  {
    page: "accessibility",
    slug: "accessibility",
    nav: "Accessibility",
    title: "Playing with a Screen Reader" + SUFFIX,
    description:
      "How to play Swarm MMO by keyboard with a screen reader: the map cursor, sending probes, upgrading, and hearing attacks as they happen.",
    heading: "Accessibility",
    lead: "How to play by keyboard with a screen reader.",
    body: `
<h2>The game in short</h2>
<p>The map is a galaxy of bodies: planets, suns, bases, meteorites, and one black hole at the centre of each galaxy. You start with one home planet. Every planet you own makes probes over time. Sending probes at another body attacks it, and if enough arrive you take it over. Other players are doing the same around you. The long-term goal is to take every sun in a galaxy and then its black hole (see <a href="/wiki/getting-started">Getting Started</a>).</p>
<h2>Turning on the map cursor</h2>
<p>Press <b>M</b> anywhere outside a text field. You hear "Map cursor on", followed by the body nearest the middle of the view. Press <b>M</b> again to turn it off. The game remembers the setting next time.</p>
<p>While the cursor is on, the arrow keys move from body to body instead of scrolling the map.</p>
<h2>Your first turn</h2>
<ol>
<li>Press <b>Home</b>. The cursor jumps to your strongest planet; at the start that is your home planet.</li>
<li>Press <b>R</b> to hear what is around you, sorted by direction: how many of the bodies are yours, allied, enemy or neutral, and how far away the nearest one is.</li>
<li>Press <b>Space</b> to select your home planet. You hear "1 selected".</li>
<li>Use the arrow keys to move to a <b>neutral planet</b>. Because your planet is selected, each reading now ends with how long a send would take, or says the target is out of reach.</li>
<li>Press <b>Enter</b> on the target. The <a href="/wiki/attacking">send dial</a> opens. The arrow keys change the amount by 1%, and Page Up and Page Down by 10%. Enter sends that amount. Shortcuts: <b>0</b> sends everything, and <b>C</b> sends exactly enough to take the target.</li>
<li>Press <b>Escape</b> to clear the selection when you are done.</li>
</ol>
<h2>Finding your way around</h2>
<table>
<thead><tr><th>Key</th><th>What it does</th></tr></thead>
<tbody>
<tr><td>Arrow keys</td><td>Go to the nearest body in that direction. North is up. Each step tells you the direction, the distance in grid cells, and the body: owner, kind, name, level and garrison. For example: "north-east, 14 cells: enemy planet Vega, level 12", followed by its garrison and owner</td></tr>
<tr><td>Shift + arrow keys</td><td>Go only to bodies with the same kind of owner as the current one. For example, from an enemy planet to the next enemy body</td></tr>
<tr><td>Page Up / Page Down</td><td>Go through your own bodies one by one</td></tr>
<tr><td>Home</td><td>Return to your strongest body</td></tr>
<tr><td>L</td><td>Where you are: which galaxy, how far from its centre and in which direction, how far from its edge, and where your nearest own body is</td></tr>
</tbody>
</table>
<p>If a direction has nothing nearby, you hear "Nothing loaded to the ..." and the view moves that way. Press the same arrow again a moment later to find what has appeared there.</p>
<h2>Upgrading and other actions</h2>
<p>Clear any selection first. Then move to one of your own bodies and press <b>Enter</b> to open its menu. The arrow keys move between its buttons, such as Upgrade (its cost is read with it), Auto-upgrade, Give and Rename. <b>Enter</b> presses the button, and <b>Escape</b> closes the menu. See <a href="/wiki/planets">Planets</a> for what an upgrade does.</p>
<h2>Staying informed</h2>
<ul>
<li><b>I</b> lists hostile swarms on their way to you, soonest first, with the direction they come from and how long until they arrive.</li>
<li>Attacks, captures, losses and incoming swarms are read out as they happen. You can turn this off in the <b>Account</b> panel.</li>
<li>If the body under the cursor changes owner, you hear "Changed hands".</li>
</ul>
<h2>Other ways in</h2>
<ul>
<li><b>F</b> opens the Focus panel, which lists your bodies and what each one can attack. It is useful when you want lists instead of walking the map.</li>
<li><b>?</b> opens the list of all keys. <a href="/wiki/controls">Controls</a> has the full tables.</li>
<li><b>Escape</b> goes back one step at a time: it closes an open menu, then clears the selection, then turns the map cursor off.</li>
</ul>`,
    related: ["controls", "getting-started", "attacking", "notifications"],
  },
  {
    page: "notifications",
    slug: "notifications",
    nav: "Logs & Notifications",
    title: "Logs & Notifications" + SUFFIX,
    description:
      "The Swarm MMO Logs panel records what happened to your planets, suns and black holes. Group subscriptions, mute what you do not want, enable push notifications.",
    heading: "Logs & Notifications",
    lead: "The Logs panel records what happened to the bodies you own, and which of it you are told about.",
    body: `
<p>The <b>Logs</b> entry in the navigation opens the Logs panel. It lists events on the bodies you own, newest first, and carries a dot while something in it is unread. Your last <b>${b.logsKept}</b> entries are kept. Each entry with a place shows it as "at x, y" with a <b>Show</b> button that moves the map there, on every device. A Clan or Command Center entry has no place to show.</p>
<h2>Subscriptions</h2>
<p>The <b>Subscriptions</b> section at the top of the panel chooses which events are recorded, in five groups:</p>
<ul>
<li><b>Planets:</b> attacked, conquered, lost, supported, and an incoming launch aimed at one of yours.</li>
<li><b>Suns:</b> the same five for <a href="/wiki/suns">suns</a>.</li>
<li><b>Black holes:</b> the same five again, plus <b>Black Hole Unstable</b> when yours starts eating its own garrison, naming how many hours it buys, and <b>Galaxy Collapsed</b> if that garrison runs out; kept apart because losing one loses you the galaxy.</li>
<li><b>Clan:</b> invites, joining, being removed, and a body given to or received from a clanmate, and <b>Non-Aggression Pact</b> events: offered, accepted, cancelled, offer dropped, ended, and a swarm lost to a pact (see <a href="/wiki/clans">Clans</a>).</li>
<li><b>Other:</b> a <a href="/wiki/meteorites">meteorite</a> paying out, an invite paying out, one line per <a href="/wiki/command-center">Command Center</a> run, and one per watch alert.</li>
</ul>
<p>Each group has a switch that mutes or restores everything in it at once. Open a group to set its entries individually.</p>
<p>Muting stops the event being recorded at all, so nothing arrives in the panel and nothing is sent. Entries already stored come back when you turn the type on again; what happened while it was muted is gone.</p>
<p>When the same player attacks, supports or launches at your planets, suns, bases or black holes again, and their earlier entry of that type is still unread at any body of that kind (any of your planets, any of your suns, and so on) with its latest event under ${b.logGroupMinutes} minutes old, the new event is added to that entry instead of getting its own. The entry shows the total number of probes, super-probes or megaprobes and how many times it happened, and moves to the top of the panel, pointing at the body hit last. Opening the Logs panel marks everything read, so the next event starts a new entry. Conquests, losses and Clan, Base and Command Center entries are never merged.</p>
<h2>Push notifications</h2>
<p>Below the subscriptions is a <b>Push notifications</b> switch, on browsers that support them. With it on, the first event of a group arrives as a notification on that device, and each merged repeat quietly updates that notification, without sound or vibration, instead of sending another. It is per device, so enabling it on your phone leaves your desktop as it was, and a muted type sends nothing. Up to <b>${b.pushDevices}</b> devices can be registered at once; turning it on past that stops notifications on the one you enabled longest ago.</p>
<p>A watch from the <a href="/wiki/command-center">Command Center</a> can also send an email when it alerts, if you tick <b>Also email me</b> on its preset.</p>`,
    related: ["controls", "attacking", "black-holes", "clans"],
  },
  {
    page: "rules",
    slug: "rules",
    nav: "Rules",
    title: "Rules" + SUFFIX,
    description:
      "The rules of Swarm MMO: no cheating or botting, abusive chat, offensive names or griefing. The penalties are warnings, mutes, bans and removal.",
    heading: "Rules",
    body: `
<ul>
<li><b>No cheating or botting:</b> no bots, scripts, macros, browser extensions or modified clients that play for you, and no exploiting bugs. The in-game automations and the <a href="/wiki/command-center">Command Center</a> are allowed.</li>
<li><b>No abusive chat:</b> no harassment, insults, threats, slurs or hate speech, in global or clan chat.</li>
<li><b>No offensive names:</b> this covers your username, your clan's name and the names you give to bodies on the map.</li>
<li><b>No griefing:</b> deliberately spoiling the game for other players in ways that are not part of normal play. Attacking a player, taking their suns and wiping out their empire is normal play.</li>
</ul>
<p>To report a player who breaks one, click <b>Report</b> on their player card or on one of their messages in global chat, and pick the rule as the reason.</p>
<h2>Penalties</h2>
<p>Moderators choose the penalty to fit what happened and whether it has happened before. Every penalty goes into the public moderation log with its reason; <a href="/wiki/moderation">Moderation</a> has the details.</p>
<ul>
<li><b>Warning:</b> a message you see the next time you open the game.</li>
<li><b>Mute:</b> you cannot post in global or clan chat, for a set time of up to <b>${b.modBanDays} days</b>.</li>
<li><b>Reset name:</b> your username becomes a generated <b>Guest-...</b> name and the names you gave to bodies are cleared.</li>
<li><b>Ban:</b> a suspension for a set time of up to <b>${b.modBanDays} days</b>. You cannot attack, upgrade, chat, rename or restart. You keep your empire and your automations keep running.</li>
<li><b>Removal from the game:</b> every planet, sun, base and black hole you hold goes neutral, you leave your clan, and the account is banned for good. Its email address and device cannot be used for a new account.</li>
</ul>`,
    related: ["moderation", "automation", "command-center", "clans"],
  },
  {
    page: "moderation",
    slug: "moderation",
    nav: "Moderation",
    title: "Moderation" + SUFFIX,
    description:
      "Moderators in Swarm MMO warn, mute, ban and remove players. What each action does, which need a second moderator, the daily limits and the public log.",
    heading: "Moderation",
    body: `
<p>Moderators are players the game owner has appointed. They show a <b>Mod</b> badge next to their name in chat and on their player card. A moderator cannot act on themselves, on another moderator or on the owner, and every action needs a written reason.</p>
<h2>Where moderators act</h2>
<p>Click a player on the map, in the leaderboard or by a chat name to open their player card; a moderator's actions are on it. The <b>Moderation</b> panel, opened from the <b>Account</b> panel, lists the open proposals waiting for a second moderator and the moderation log.</p>
<h2>Actions</h2>
<ul>
<li><b>Warn:</b> the player sees a message the next time they open the game and dismisses it.</li>
<li><b>Delete a chat message:</b> removes one message from global chat.</li>
<li><b>Reset name:</b> the username becomes a generated <b>Guest-...</b> name and every name the player gave to a body is cleared.</li>
<li><b>Mute:</b> the player cannot post in global or clan chat.</li>
<li><b>Ban:</b> the player cannot attack, upgrade, chat, rename or restart. Their automations and scheduled Command Center presets keep running, and they can still turn automations off.</li>
<li><b>Reset automations:</b> deletes every relay and upgrade automation and unschedules every scheduled Command Center preset. The saved presets stay.</li>
<li><b>Remove:</b> every planet, sun, base and black hole the player holds goes neutral and keeps its probes. Their swarms and automations are deleted, they leave their clan (a clan they led is disbanded) and they are banned permanently. The email address and the guest device cannot be used to make a new account.</li>
</ul>
<h2>Reporting a player</h2>
<p>Click <b>Report</b> on another player's card, or on one of their messages in global chat, to flag them to the moderators. Pick a reason (cheating or botting, abusive chat, offensive name, griefing or other) and add a note if you like. A report from a chat message carries that message with it, so moderators can read it after the chat has scrolled on.</p>
<p>Only moderators see reports; you see your own as <b>You have reported this player</b> on the card. You can have one open report per player, and you may file at most <b>${b.modReportsPerDay}</b> in 24 hours, counted from the first one. Banned players cannot report.</p>
<p>Reports are listed in the <b>Reports</b> queue at the top of the <b>Moderation</b> panel, grouped by player with the most reported first. A report closes when a moderator acts on that player, when a moderator dismisses it (the dismissal goes into the moderation log), or after <b>${b.modReportExpiryDays} days</b>.</p>
<h2>One moderator or two</h2>
<p>One moderator can warn, delete a message, reset a name, reset automations, and mute or ban for up to <b>${b.modSoloBanHours} hours</b>. They can also lift a ban or mute that one moderator issued alone.</p>
<p>A second moderator has to approve a ban or mute longer than ${b.modSoloBanHours} hours (the longest is <b>${b.modBanDays} days</b>), a removal, and the lifting of a ban or mute that needed two moderators. The action runs as soon as the second moderator approves. A proposal nobody approves is dropped after <b>${b.modProposalExpiryHours} hours</b>.</p>
<h2>Daily limits</h2>
<p>In any 24 hours a moderator may act alone at most <b>${b.modSoloSanctionsPerDay}</b> times for warnings, deleted messages, name resets, mutes and bans, and <b>${b.modSoloResetsPerDay}</b> times for automation resets. Past that, each further action needs a second moderator.</p>
<h2>Public record</h2>
<p>Every action is written to the moderation log, which every player can read. Bans are public as well: a banned player's card says so. If the owner takes a moderator's role away, the bans and mutes that moderator issued alone are lifted.</p>
<h2>If you are banned</h2>
<p>A banned player sees a screen with the reason and the time the ban ends, or that it is permanent.</p>`,
    related: ["rules", "controls", "automation", "clans", "notifications"],
  },
  {
    page: "cosmetics",
    slug: "cosmetics",
    nav: "Credits & Cosmetics",
    title: "Credits & Cosmetics" + SUFFIX,
    description:
      "Credits are Swarm MMO's optional premium currency for skins, emotes and recolors. Buy them, win them from meteorites and quests, or earn them by invites.",
    heading: "Credits & Cosmetics",
    body: `
<p>Credits buy cosmetics and tools for managing an empire you already have. They never grant probes, production or combat strength.</p>
<h2>What they buy</h2>
<ul>
<li><b>Skins:</b> animated looks for your planets, suns and swarms that everyone can see. Preview them live before buying.</li>
<li><b>Particle effects:</b> a modifier layered on top of any skin, changing how its individual particles look: glow or trail.</li>
<li><b>Emotes:</b> skull, brain and bomb, on top of the six free ones described below.</li>
<li><b>Colour:</b> recolor your empire (${b.setColourCredits} credits per change). The slider shows colours as they will look in your current Colour vision mode. Under a Colour vision mode other than Default, your colour is shown lighter by an amount that depends on its hue, on your own screen only.</li>
<li><b>Reset upgrades:</b> refund all energy spent on tech and reset it to level 0, from the Tech panel (${b.upgradeResetCredits} credits).</li>
<li><b>Refund one tech:</b> from the Tech panel, set one tech back to level 0 and get its energy back (${b.techRefundCredits} credits). A tech cannot be refunded while a tech after it in the tree still has levels.</li>
<li><b><a href="/wiki/command-center">Command Center:</a></b> select planets, suns, black holes and bases by condition and apply one action to all of them, run a saved query on a timer or an event, or watch a condition and get a log line when it is met (${b.commandCentreCredits} credits for ${b.commandCentreDays} days, or ${b.commandCentreDayCredits} for a single day).</li>
<li><b>CPU regen boost:</b> x${b.cpuBoostMultiplier} Command Center CPU regen for ${b.cpuBoostHours} hours (${b.cpuBoostCredits} credits), while the Command Center is rented.</li>
</ul>
<h2>Where they come from</h2>
<p>You can buy them in the Customize panel (the palette icon), or earn them three ways:</p>
<ul>
<li>Hold a <a href="/wiki/meteorites">meteorite</a> for its hour: ${b.meteoriteReward} credit.</li>
<li>Finish each of the five <a href="/wiki/getting-started">quests</a>: ${b.questReward} credits apiece, once.</li>
<li>Invite a player who reaches ${b.referralQualifyEnergy} total energy: ${b.referralReward} credits.</li>
</ul>
<p>Earning works on a guest account, and credits you earn as a guest follow you into the account you sign into. Spending them needs a verified email: on a guest account, buying, recolouring and resetting tech stay disabled, and the button says why.</p>
<p>Credit packs show their price in the currency of your browser's language and region, and in US dollars when there is no match. The Checkout page charges in the local currency of where you pay from, so the amount there can differ from the panel. When Stripe has to convert, it adds a conversion fee of 2 to 4%; paying in the original currency avoids it. Checkout also accepts Alipay, and charges in Chinese yuan when you pay from China. The pack that gives the most credits for the money carries a <b>Best value</b> tag. From time to time a bonus sale runs: every pack gives extra credits at its normal price, and the panel shows the bonus on each pack together with the time left. Sales start at irregular times and on fixed dates, such as Christmas from 24 December. While one runs, a popup with the same offers opens when you start a session.</p>
<h2>Invite links</h2>
<p>The Customize panel also holds your invite link, <code>swarm-mmo.com/?ref=CODE</code>. When somebody starts a new account through it and reaches <b>${b.referralQualifyEnergy} total energy</b>, you get <b>${b.referralReward} credits</b>. There is no limit on how many invites you can be paid for. Invites pay double, <b>${b.referralCampaignReward} credits</b>, during invite events: for three days from Valentine's Day (${b.inviteValentinesDay} February) and from the International Day of Friendship (${b.inviteFriendshipDay} July), and at random times roughly once a month. The new account has to be started while an event runs; it pays the doubled amount even if it reaches the bar afterwards. The invite line in the Customize panel shows the doubled amount and the time left while one is running.</p>
<p>Energy comes from owned suns at 1 per sun per minute, so that bar is around ${b.referralQualifyHours} hours of holding one. The reward arrives long after the player signs up, and only if they stay. The same panel shows how many people you have invited and how many have paid out.</p>
<h2>Emotes</h2>
<p>An emote is a small glyph you pin on one of your own bodies: a planet, sun, base, meteorite or black hole. Everyone on the map sees it just above the body for <b>${b.emoteLifetimeMinutes} minutes</b>, then it fades out and disappears.</p>
<p>Open the ring of your own planet, sun, base or black hole and choose <b>Emote</b> to pick one. Clicking your own meteorite opens the emote ring directly. The ring offers six free emotes (shield, crossed swords, angry face, laughing face, question mark, exclamation mark) plus any you have bought. A body carries at most one emote at a time; choosing another replaces it and restarts the timer, and <b>Clear</b> takes it off early. You can have up to <b>${b.emoteMaxActive}</b> emotes showing across the map at once, and an emote disappears if the body it is on changes owner or leaves the map.</p>
<p>Three more, skull, brain and bomb, are sold for credits under <b>Emotes</b> in the Customize panel and join the ring once bought.</p>
<h2>Naming</h2>
<p>Open the ring of your own planet, sun, base or black hole and choose <b>Rename</b> to give it a name, up to <b>${b.maxBodyNameLength} characters</b>. Leave the field empty to remove the name. A name is unique across the whole world regardless of case, so "Vega" and "VEGA" can never both exist. Naming needs a verified email, the same as your username. A guest account has no Rename entry.</p>
<p>A name stays with the body when it changes hands by capture or by a gift to a clanmate; only the current owner can change it again. It shows under the body on the map, as a tooltip when the pointer is on it, in the middle of its ring, and in the Focus panel and Command Center lists. A black hole's name also names its galaxy, shown on the galaxy's disk at the most zoomed-out view (see <a href="/wiki/black-holes">Black Holes</a>). The name disappears with the body: a collapsed galaxy loses every name in it, and a base loses its name when it disappears. Meteorites cannot be named.</p>`,
    related: ["meteorites", "energy-and-tech", "getting-started", "command-center"],
  },
  {
    page: "command-center",
    slug: "command-center",
    nav: "Command Center",
    title: "Command Center" + SUFFIX,
    description:
      "The Command Center is a rented Swarm MMO panel that selects planets, suns, black holes and bases by condition and applies one action to every match.",
    heading: "Command Center",
    lead:
      "A query builder for an empire too large to click through. Pick a subject, stack filters, pick one action, apply it to every match.",
    body: `
<p>The Command Center costs <b>${b.commandCentreCredits} credits for ${b.commandCentreDays} days</b>, or <b>${b.commandCentreDayCredits} credits for a single day</b>, and needs a verified account. Open it from Empire in the navigation. Renewing early adds the plan's days to what is left, whichever plan you pick.</p>
<p>The panel opens without paying. Subjects, filters, actions and the match counts all work, so you can build a query and read what it would do first. Apply is the part the rent turns on. Automation you set up through it keeps running after the subscription lapses.</p>
<p>Closing the panel keeps the query you were building, so it is still there when you reopen it, for example after closing it to pick a body on the map for <b>Use map selection</b>.</p>

<h2>Select</h2>
<p>One subject at a time: <b>planets</b>, <b>suns</b>, <b>black holes</b>, or <b>bases</b>. Planets and suns cover the ones you own. Black holes and bases cover every one in the world, including neutral and hostile ones, so the panel doubles as a way to find an enemy's empty base or an uncollapsed black hole.</p>

<h2>Filter</h2>
<p>Filters combine with AND. Every one of them:</p>
<ul>
<li><b>All subjects:</b> probes above or below a number; within a distance of a point.</li>
<li><b>All subjects but bases:</b> in a given galaxy. A base belongs to no galaxy, so this one does not apply to it.</li>
<li><b>Planets and bases:</b> level above, below or exactly a number; at max level (${b.maxPlanetLevel}); below max level; can afford its upgrade (probes for a planet, super-probes for a base, both ${b.upgradeCostPerLevel} &times; level&sup2;).</li>
<li><b>Planets only:</b> has or has no auto-upgrade; has or has no probe automation; idle, meaning neither kind; inside or outside a friendly sun's or base's radius (${b.sunRadius} grid units for a sun, up to ${b.baseRadiusMax} for a base).</li>
<li><b>Planets and suns:</b> under attack; the automation aims at the same tier or the tier above; ; near the event within a distance, on a preset that runs on an event.</li>
<li><b>Suns:</b> has or has no super-probe automation; more than N of your planets within the sun's radius.</li>
<li><b>Black holes and bases:</b> yours, unclaimed, or held by someone else.</li>
<li><b>Black holes only:</b> ready to collapse; your sun control at or above a percentage.</li>
</ul>
<p>The galaxy and distance filters name a place rather than a number, so buttons fill them in. <b>Map selection</b> reads the planet or sun selected on the map; <b>View centre</b> and <b>Galaxy in view</b> read the camera. Distance is in grid units, the same unit a sun's radius of ${b.sunRadius} is measured in.</p>

<h2>Action</h2>
<p>One action per run.</p>
<ul>
<li><b>Planets:</b> set or unset auto-upgrade; upgrade one level; upgrade as far as affordable; remove probe automation; automate to the nearest friendly sun at a threshold of ${b.thresholdMin} to ${b.thresholdMax} (the low end rises with the planet's own level); automate at a target picked on the map; send a percentage of probes to the nearest friendly sun, a picked target, the nearest unclaimed planet, the nearest unclaimed sun, or the nearest planet of a player you choose; send a percentage of probes to the event's body, on a preset that runs on an event.</li>
<li><b>Suns:</b> automate to the galaxy black hole at a threshold of ${b.thresholdMin} to ${b.thresholdMax}; automate at a picked sun; remove super-probe automation; send a percentage of the garrison to the galaxy black hole, a picked sun, or the nearest unclaimed sun.</li>
<li><b>Bases:</b> upgrade one level, or as far as its garrison affords. Modules are built from the base's own Build panel and a base carries no automation, so upgrading is all there is.</li>
<li><b>Every subject:</b> select the matches on the map, which hands them to the ordinary selection toolbar; or <b>Notify me</b>, which turns the preset into a watch.</li>
</ul>
<p>Black holes have no bulk action beyond selecting and watching. Collapsing a galaxy stays a single deliberate click.</p>
<p>Per-body actions resolve a target for each body separately: every planet finds its own nearest friendly sun or unclaimed neighbour, and every sun feeds its own galaxy's black hole. The three unclaimed-target actions are the ones that expand, and they cost the most CPU. Sending at the nearest unclaimed body looks past one that swarms already in flight, from anyone, are enough to take: probes pile onto a heavy neighbour until it falls, then move to the next one out.</p>
<p>Attacking a named player works the same way, against the planets that player owns: pick them from the list beside the percentage, and every planet aims at their nearest one in its own galaxy. A planet whose galaxy holds none of theirs does nothing. You cannot pick yourself.</p>

<h2>CPU</h2>
<p>Applying a command spends CPU. The pool holds <b>${b.cpuMax}</b> and refills at <b>${b.cpuRegenPerMin} per minute</b>, so an empty pool is full again in ${b.cpuFullMinutes} minutes. The bar above Apply shows what is left and what the command in front of you would cost.</p>
<p>A regen boost is available while the Command Center is rented. It costs ${b.cpuBoostCredits} credits and for the next ${b.cpuBoostHours} hours multiplies the refill rate by ${b.cpuBoostMultiplier}, to ${b.cpuBoostRegenPerMin} per minute, so an empty pool is full in ${b.cpuBoostFullMinutes} minutes instead of ${b.cpuFullMinutes}. The pool size does not change, and buying the boost again while it runs adds another ${b.cpuBoostHours} hours instead of stacking.</p>
<p>The price is per body the action actually changes:</p>
<ul>
<li><b>${b.cpuCostOwn} CPU:</b> anything that stays inside your own empire: setting or clearing automations, upgrading planets and bases, and sending at your own suns, black holes or a target you picked.</li>
<li><b>${b.cpuCostNeutralPlanet} CPU:</b> sending at the nearest unclaimed planet. A full pool takes ${b.cpuNeutralPlanetsPerPool} of them.</li>
<li><b>${b.cpuCostNeutralSun} CPU:</b> sending at the nearest unclaimed sun.</li>
<li><b>${b.cpuCostHostile} CPU:</b> any change aimed at a body another player owns, whatever the action: a picked enemy planet or sun, the nearest planet of a chosen player, or a black hole someone else holds. Clan allies do not count. A full pool pays for ${b.cpuHostilePerPool} of them.</li>
</ul>
<p>Each body is priced by its own target, so a command over suns in several galaxies pays the higher price only where the black hole belongs to someone else.</p>
<p>Bodies the action leaves alone cost nothing, so running "set auto-upgrade" over an empire a second time is free. Apply runs all of a command or none of it, and a command bigger than a full pool has to be narrowed with a filter, unless <b>Allow partial execution</b> is ticked: then it runs on as many bodies as the pool pays for and stops there, refused only when the pool cannot pay for even one change. A scheduled run draws from the same pool and follows the same rule.</p>

<p>Each check of a watch costs a flat <b>${b.watchCpuCost} CPU</b>, however many bodies it matches. A check the pool cannot pay for is skipped and changes nothing.</p>

<h2>Counts before you apply</h2>
<p>The footer reads <b>matched</b>, <b>will change</b>, and <b>skipped</b>.</p>
<ul>
<li><b>Matched</b> is how many bodies pass the filters.</li>
<li><b>Will change</b> leaves out the ones the action would do nothing to, such as auto-upgrade on a planet that already has it, or an unclaimed neighbour already covered by swarms in flight.</li>
<li><b>Skipped</b> counts sends too small to land anything. Probes convert ${b.superProbeCost}:1 into super-probes at a sun and super-probes convert ${b.megaProbeCost}:1 into megaprobes at a black hole, and a target in another galaxy raises those floors by its border toll. Sends held back by the small-swarm allowance are counted here too.</li>
</ul>
<p>Apply is disabled when nothing would change.</p>
<p>Under the counts is the list of matches, one row per body, showing its id and probe count, and its level for a planet. Clicking a row centres the camera on that body. A column header orders the list by that column, and clicking the same header again reverses it; it opens on probes, highest first. The list is paged, so a query matching more bodies than fit on a page still lists all of them.</p>

<h2>Presets</h2>
<p>A query you have built can be saved under a name and loaded again later, up to ${b.commandPresets} of them. A preset stores the subject, the filters, the action and its value, along with the target picked on the map or the player chosen from the list. Saving a name you already have overwrites it.</p>
<p>Only a query the panel would let you apply can be saved, so an action that needs a target needs one picked first. If the target is gone by the time you load the preset again, everything else comes back and Apply asks you for a new one.</p>

<h2>Schedules</h2>
<p>Each preset has a minutes field and a Schedule button, from <b>${b.commandScheduleMinMinutes} minutes</b> to <b>${b.commandScheduleMaxHours} hours</b>. Scheduling only arms the timer, so the first run happens one interval later; Apply still runs the preset immediately. A scheduled preset shows how often it runs, when the next run is due, the result of the last one, and a Stop button.</p>
<p>A scheduled run is Apply without the click: same rent requirement, same CPU price per body it changes, and by default it runs all of the command or none of it. A preset saved with <b>Allow partial execution</b> ticked runs on as many bodies as the pool covers instead of being skipped. Its next scheduled run continues from the body after the last one reached, restarting from the beginning once a run gets through the whole list; Apply itself always starts from the first body. The run is skipped, not shortened, when the previous run over your empire is still going, while the Command Center subscription has lapsed, or, without partial execution, when the pool cannot cover the whole command; the preset says so, and a lapsed schedule resumes on its own once the rent is renewed. This differs from the planet and sun automations set up through the panel, which keep running through a lapse.</p>
<p>If the saved query can no longer run, for example because the player it targets is gone, the schedule stops and the preset says so. The action that selects the matches on the map cannot be scheduled, since it runs in your browser rather than on the server. Deleting a preset asks for confirmation and ends its schedule. Saving over one with the same name keeps the schedule, unless the new query cannot run on a timer, in which case the schedule stops. Each run writes the same log line Apply does.</p>

<h2>Triggers</h2>
<p>A preset can run on an event instead of a timer. Each preset in the list has a selector for when it runs: <b>On a timer</b>, or one of <b>Incoming at a planet</b>, <b>Planet attacked</b>, <b>Planet lost</b>, <b>Incoming at a sun</b> and <b>Sun attacked</b>. Incoming means a hostile launch at one of your bodies, noticed when it is launched, so before it lands. A preset runs on a trigger or on a timer, never both: picking an event stops its timer, and scheduling it stops its trigger. Watches have no trigger.</p>
<p>The first event arms the trigger and the preset runs <b>${b.triggerDelaySeconds} seconds</b> later, so a burst of arrivals becomes one run. After it fires, the trigger ignores events for <b>${b.triggerCooldownMinutes} minutes</b>, whatever the run did. The preset row shows how long it still ignores them.</p>
<p>A triggered run is Apply without the click: same rent requirement, same CPU price per body it changes, partial execution as saved, and the same log line. Muting that line in Logs does not stop the trigger.</p>
<p>Two parts of a query only exist for triggers. The planet and sun filter <b>near the event within</b> a distance keeps the bodies close to where the event happened, and cannot be combined with <b>within a distance of a point</b>. The planet action <b>Send to the event's body</b> sends a percentage of probes at the body the event happened at, priced at ${b.cpuCostHostile} CPU if another player owns it. If that body no longer exists when the trigger runs, the run is skipped and the preset says so. A query using either one cannot be applied or put on a timer.</p>
<p>For example, <b>Incoming at a planet</b> with <b>near the event within</b> 30 and <b>Send to the event's body</b> 40% sends reinforcements from nearby planets before the attack lands.</p>

<h2>Watches</h2>
<p>The <b>Notify me</b> action is offered for every subject. It has one number, <b>matches at least</b>, from 1 to ${b.watchThresholdMax}. A watch has no Apply button: save it as a preset and schedule it like any other, from <b>${b.commandScheduleMinMinutes} minutes</b> to <b>${b.commandScheduleMaxHours} hours</b>.</p>
<p>When the number of matches reaches that number, the watch writes one line to the Logs panel, titled Watch, naming the preset and the count. Its <b>Show</b> button moves the map to the first match. Like any other line it can be muted under Subscriptions (the Other group), and it reaches push notifications if those are enabled.</p>
<p>A watch alerts only when the condition goes from not met to met, then stays silent for <b>${b.watchDedupHours} hours</b>. A rise during that time is ignored, not delayed: the next alert needs the count to drop below the number and reach it again once the ${b.watchDedupHours} hours are over.</p>
<p>A watch preset has an <b>Also email me</b> checkbox, available once your account has a verified email address. With it ticked, the alert that writes the log line also sends one email, under the same rule: one alert is one log line and at most one email. You get at most <b>${b.watchEmailsPerDay}</b> watch emails per UTC day across all watches; past that the log line is still written and only the email is skipped. An email that could not be sent within an hour of the alert is dropped. Each email has a link that turns email off for that watch only, which then keeps writing to Logs. The new-galaxy email setting does not affect watch emails, and the link does not affect new-galaxy emails.</p>
<p>Like schedules, watches do not check while the subscription has lapsed, and resume when it is renewed. The preset shows the result of the last check and, after an alert, when it fired and how long the watch stays silent.</p>

<h2>Research queue</h2>
<p>The Command Center also runs a research queue for the <b>Tech</b> panel: up to <b>${b.researchQueueMax}</b> tech levels, bought in order with energy once a minute. It pauses while the subscription has lapsed and keeps its entries. <a href="/wiki/energy-and-tech">Energy &amp; Tech Tree</a> has the details.</p>

<h2>Large empires</h2>
<p>A command runs in slices of up to ${b.commandBatchSize} changes and continues until it reaches the end of your bodies, re-checking the filters against live probe counts as it goes. One line lands in your log when the run finishes. Pressing Apply counts as one action against the burst throttle on the <a href="/wiki/automation">automation</a> page, however many bodies it goes on to touch.</p>`,
    related: ["automation", "planets", "suns", "cosmetics"],
  },
  ];
}
