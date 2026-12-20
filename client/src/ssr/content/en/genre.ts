// The English genre pages: the category hub and the comparisons under it.
//
// These answer a search rather than document a mechanic. A reader arrives from a query like
// "games like ogame", knows nothing about the game, and is deciding in about ten seconds
// whether to keep reading. So each page states what the game is, compares it honestly to
// the thing the reader typed, and says plainly what it does not do. A page that only
// pitched would be a doorway page, and would deserve to be treated as one.
//
// Bodies are trusted, hand-authored HTML (intentional <b>/<table>) and are injected raw.
// Everything else is rendered as text and escaped, so those fields carry plain "&".
//
// Numbers come only from `b`, so a retuned constant moves every locale at once.
// Hand-typed grouped figures are caught by numbers.test.ts.
//
// JSX-free: the Playwright specs import this module.
import { PLAY_PATH } from "../../site.js";
import type { Balance } from "../numbers.js";
import type { GenreHubContent, GenrePage } from "../../types.js";

const SUFFIX = " — Swarm MMO";

export function genreHub(b: Balance): GenreHubContent {
  return {
    segment: "space-strategy-games",
    // Query ownership, checked by keywordOwnership.test.ts: the hub owns the space MMO head
    // term since 82da813 (5 Oct 2026). Do not move it to the space-mmo article or the landing.
    title: "Space MMO and Strategy Games in the Browser" + SUFFIX,
    description:
      "Space MMOs compared: OGame, EVE Online, DarkOrbit and Swarm MMO by download, pace and persistent world, plus the browser strategy games around them.",
    heading: "Space MMOs and strategy games in the browser",
    lead: "The two halves of the genre, the four questions that separate them, and where Swarm MMO sits.",
    introHtml: `
<p>Space strategy in a browser covers two fairly different kinds of game, and most of what people mean by "a game like the one I used to play" comes down to which of the two they mean.</p>

<h2>Two kinds of game</h2>
<p><b>Tick-based empire builders.</b> You hold a planet, queue buildings, wait for a mine to finish, and send fleets that arrive hours later. OGame is the reference point and most of the genre keeps its shape: several resources, a research tree, a build queue, an alliance to coordinate with. A session is a few minutes of setting queues, and the waiting happens whether or not you are watching.</p>
<p><b>Real-time territory games.</b> You drag units from one planet to another and the fight resolves on arrival, in seconds. Galcon is the reference point. Production is automatic, there is no queue, and the only decision is where to send what you already have. A session lasts as long as the match does.</p>
<p>Swarm MMO is the second shape running on the first shape's clock. Probes are the only resource and dragging is the only order you give, but the galaxy is persistent and shared: every swarm crosses a map other people are fighting over at the same time, which is what makes it a <a href="/space-strategy-games/space-mmo">space MMO</a> rather than a self-contained match.</p>

<h2>Space MMOs at a glance</h2>
<table>
<thead><tr><th>Game</th><th>Download</th><th>Pace</th><th>Persistent world</th></tr></thead>
<tbody>
<tr><td>OGame</td><td>No, browser</td><td>Build queues, fleets take hours</td><td>Yes, many universes</td></tr>
<tr><td>EVE Online</td><td>Yes, PC client</td><td>Real-time flight and combat</td><td>Yes, one shared server</td></tr>
<tr><td>DarkOrbit</td><td>Yes, game client</td><td>Real-time ship combat</td><td>Yes, many servers</td></tr>
<tr><td>Swarm MMO</td><td>No, browser and phone</td><td>Real-time swarms, no build queue</td><td>Yes, galaxies without rounds</td></tr>
</tbody>
</table>
<p>The <a href="/space-strategy-games/like-ogame">OGame comparison</a> goes through the first row in detail.</p>

<h2>Four questions worth asking</h2>
<p>Screenshots in this genre all look alike. These are the differences that change how a game actually plays.</p>
<p><b>Does it run while you are away?</b> In Swarm MMO a planet at level L produces L probes a minute whether you are connected or not, up to level ${b.maxPlanetLevel}, and nothing decays. A planet can sit on a stockpile for a week. The same is true of everyone else's planets, so coming back to a smaller empire than you left is an ordinary outcome rather than a bug.</p>
<p><b>Can you buy strength?</b> Credits buy skins, emotes, colours and the Command Center panel, which starts at ${b.commandCentreDayCredits} credits for a single day, or ${b.commandCentreCredits} credits for ${b.commandCentreDays} days. They never buy probes, production or combat strength. Meteorites pay ${b.meteoriteReward} credits and the ${b.questCount} starting quests pay ${b.questCreditsTotal} credits in total, so the currency is reachable without spending anything.</p>
<p><b>Does it end?</b> Plenty of browser strategy games run in rounds and wipe everyone at the end of each one. Swarm MMO has no rounds. It has a win condition: hold every sun in a galaxy, capture the black hole at its core, stockpile ${b.collapseThreshold} megaprobes on it, and collapse it. The collapse destroys that galaxy, your own planets included, and permanently raises the energy every sun you own produces afterwards. A galaxy can also end on its own: an ungarrisoned black hole goes unstable at day ${b.instabilityDays} and eventually collapses it with nobody paid.</p>
<p><b>Does it work on a phone?</b> Dragging, Select mode and the radial menus were built for a touchscreen as well as a mouse, and the site can be added to a home screen as a Progressive Web App. There is no separate mobile version to be behind the desktop one.</p>

<h2>Where the numbers live</h2>
<p>Every figure on this page comes out of the game's own constants. The <a href="/wiki">wiki</a> documents the rest of them: production and upgrade costs on <a href="/wiki/planets">Planets</a>, how a fight resolves on <a href="/wiki/attacking">Attacking</a>, and the full path to a collapse on <a href="/wiki/black-holes">Black Holes</a>.</p>`,
    comparisonsHeading: "If you played something else",
    questionsHeading: "Questions",
    guidesHeading: "Guides",
    guidesLeadHtml:
      'The wiki documents every mechanic with the numbers the code uses. <a href="/wiki">All topics</a>.',
    faq: [
      {
        question: "What is the best browser space strategy game?",
        answer:
          'There is no single answer, because the genre splits into slow empire builders and fast territory games and those suit different people. If you want queues, research and fleets that take hours, the OGame family is what you are after. If you want to give one kind of order and see it resolve in seconds, Swarm MMO or Galcon is closer. The <a href="/space-strategy-games/like-ogame">OGame comparison</a> spells out the difference.',
      },
      {
        question: "Are browser strategy games always pay-to-win?",
        answer:
          "Many are, in the specific sense that money buys production or build speed. It is worth checking what a game's currency actually does before investing time. In Swarm MMO credits buy cosmetics and one interface panel, and nothing that affects a fight.",
      },
      {
        question: "Do I need to install anything to play Swarm MMO?",
        answer:
          "No. It runs in any modern browser on desktop or mobile, and you spawn as a guest without an account. Linking an email keeps your progress across devices.",
      },
      {
        question: "How long does a session take?",
        answer:
          "As long as you want. Sending a swarm and watching it land takes under a minute, and automation can hold an empire together between sessions. The endgame is measured in days, not minutes.",
      },
    ],
  };
}

export function genrePages(b: Balance): GenrePage[] {
  return [
    {
      page: "space-mmo",
      slug: "space-mmo",
      nav: "Free space MMO",
      // Query ownership, checked by keywordOwnership.test.ts: this article takes the
      // shared-galaxy angle so it does not compete with the hub or the landing page. 2db5eb9
      // gave it the landing title and both pages slipped; do not repeat that.
      title: "Space MMO with One Shared Galaxy" + SUFFIX,
      description:
        "One persistent galaxy shared by every player, running in the browser: clans, a live leaderboard, and no download or account needed. Free to play.",
      heading: "Free space MMO in the browser",
      lead: "What is massively multiplayer about it, what a session looks like, and what it costs.",
      body: `
<p>Swarm MMO is a free space MMO that runs in the browser: a real-time strategy game set in a spiral galaxy. Every player is on the same map at the same time, the map keeps running when nobody is looking at it, and what you take stays yours until someone takes it back. It runs in a browser tab on a desktop or a phone.</p>

<h2>What makes it an MMO</h2>
<ul>
<li><b>One shared world.</b> There are no instances, lobbies or private matches. You spawn into a live galaxy next to other players, and new galaxies open as the existing ones fill.</li>
<li><b>Persistence.</b> A planet at level L produces L probes a minute whether you are online or not, up to level ${b.maxPlanetLevel}. Other players' planets do the same, so the map changes while you are away.</li>
<li><b>Clans.</b> Members reinforce each other's planets instead of attacking them, share a clan chat, and a galaxy counts as held when the clan between them owns every sun in it.</li>
<li><b>A public ranking.</b> The <a href="/leaderboard">leaderboard</a> ranks players and clans by lifetime energy earned.</li>
</ul>

<h2>Probes, not spaceships</h2>
<p>There is one unit: the probe. Probes are what planets produce, what you send and what fights. There are no ship classes, no fleet to compose and nothing to pilot. You drag from a planet you own to a target, choose how many probes go, and they fly over as a swarm. On arrival they fight the garrison, and if more of yours are left than theirs, the planet is yours.</p>
<p>Two larger units come from converting probes. A sun turns ${b.superProbeCost} probes into one super-probe, and a black hole turns ${b.megaProbeCost} super-probes into one megaprobe. The endgame is paid in those.</p>

<h2>A typical session</h2>
<p>Open the tab, read the log of what happened while you were away, and decide where to send what your planets produced. Taking a neutral planet takes under a minute. Automation can upgrade planets and ship probes on its own, so a session can be two minutes of checking borders or an evening of pushing into a neighbour's territory.</p>

<h2>What it costs</h2>
<p>Nothing. There is no download and no account needed to start: you spawn as a guest and can link an email later to keep your empire across devices. Credits buy skins, emotes, colours and the Command Center panel, never probes or combat strength. Meteorites pay ${b.meteoriteReward} credits and the ${b.questCount} starting quests ${b.questCreditsTotal} credits in total, so credits can be earned in the game.</p>

<h2>How a galaxy ends</h2>
<p>Each galaxy can be won. Hold every sun in it, capture the black hole at its core, stockpile ${b.collapseThreshold} megaprobes there and collapse it. The collapse destroys the galaxy, your own planets included, and permanently raises the energy every sun you own produces. Prestige, technology, credits and skins stay on the account, and there is always another galaxy to spawn into.</p>
<p><a href="${PLAY_PATH}">Play</a> in the browser, as a guest.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "Is Swarm MMO free to play?",
          answer:
            "Yes, all of it. Credits are optional, buy cosmetics and one interface panel, and can be earned in the game without paying.",
        },
        {
          question: "Does Swarm MMO have spaceships?",
          answer:
            "No ship classes. The unit is the probe, and probes move in swarms: drag from a planet you own to a target and the probes you pick fly there. A swarm plays the role a fleet does in other space MMOs, with one unit type and nothing to compose.",
        },
        {
          question: "Can I play with friends?",
          answer:
            "Yes. Start a clan or join one: clan members reinforce rather than attack each other, and a clan can take a galaxy that a solo player cannot. Founding or joining a clan needs a verified email.",
        },
        {
          question: "What happens to my planets when I log off?",
          answer:
            "They keep producing, and they can be attacked. Automation can keep upgrading and sending probes while you are away, and the log shows what happened when you come back.",
        },
      ],
      wikiLinks: ["getting-started", "clans", "black-holes", "cosmetics"],
    },
    {
      page: "like-ogame",
      slug: "like-ogame",
      nav: "Games like OGame",
      title: "Games Like OGame in the Browser, No Build Queues" + SUFFIX,
      description:
        "Five games like OGame: Astro Empires, Hades' Star, EVE Online, Travian and Swarm MMO, a free browser space MMO with no build queues.",
      heading: "Games like OGame",
      lead: "The closest games to OGame are Astro Empires and Hades' Star. Swarm MMO keeps the shared universe and the alliances and drops the build queues.",
      body: `
<p>People who leave OGame usually want the same four things somewhere else: a universe that keeps running while they are logged off, an alliance to run with, attacks that take real time to arrive, and nothing to install. Swarm MMO has all four. In almost every other respect it is a smaller and blunter game, and that is the honest summary.</p>

<h2>Side by side</h2>
<table>
<thead><tr><th></th><th>OGame</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Resources</td><td>Metal, crystal, deuterium, energy</td><td>Probes, and energy from suns</td></tr>
<tr><td>Build queue</td><td>Central to the game</td><td>None. Production is automatic</td></tr>
<tr><td>Production offline</td><td>Yes</td><td>Yes, ${b.maxPlanetLevel} probes a minute at the top level</td></tr>
<tr><td>Fleet travel</td><td>Minutes to hours</td><td>Seconds, further across a galaxy border</td></tr>
<tr><td>Combat</td><td>Ship composition, rounds, debris</td><td>Larger swarm wins, remainder holds the planet</td></tr>
<tr><td>Alliances</td><td>Alliances with ranks</td><td>Clans with ranks and shared vision</td></tr>
<tr><td>End state</td><td>Endless</td><td>Collapse a galaxy's black hole</td></tr>
<tr><td>Session</td><td>Minutes, several times a day</td><td>Minutes, or automated between visits</td></tr>
<tr><td>Install</td><td>Browser</td><td>Browser</td></tr>
</tbody>
</table>

<h2>What is genuinely different</h2>
<p>OGame's depth sits in preparation. You decide what to build, in what order, against which neighbour, and a raid is the payoff of a plan laid days earlier. Swarm MMO has none of that machinery. Every planet produces the same thing, every order is the same order, and the decisions are about where and when rather than what.</p>
<p>The other difference is the clock. A swarm lands in seconds, so a border can move while you watch. The slow clock is elsewhere: technology is bought with energy from suns you hold, runs to level ${b.maxTechLevel}, and a full run costs ${b.techRunTotal} energy, which is a goal measured in days. Crossing a galaxy border costs a share of the swarm that depends on the far side, up to all of it against a galaxy still in its first ${b.gracePeriodDays} days, so the map has real distance in it even though nothing travels for hours.</p>

<h2>What Swarm MMO does not have</h2>
<ul>
<li><b>No espionage.</b> You can see what sits on a planet if it is in your vision; there are no probes to send for a report and nothing to hide.</li>
<li><b>No fleet composition.</b> There is one unit. A fight is decided by how many arrive, not by what they are.</li>
<li><b>No research queue.</b> Technologies are one tree of probe techs, base techs and field effects, bought with energy and active at once.</li>
<li><b>No trade, market or expeditions.</b> Nothing is bought from another player and there is nowhere to send a fleet except at something.</li>
<li><b>No moons or debris fields.</b> A destroyed swarm leaves nothing behind.</li>
</ul>
<p>If those are the parts of OGame you liked, the closer alternatives are Hades' Star and Astro Empires, both of which keep the queues and the fleet detail. Swarm MMO is the wrong game for that itch and there is no point pretending otherwise.</p>

<h2>Other games like OGame</h2>
<ul>
<li><b>Astro Empires.</b> A browser space MMO with bases, several resources, research and fleets that take real time to travel. The closest match to OGame's structure.</li>
<li><b>Hades' Star.</b> Space strategy on phone and PC, with colonies, trade routes and corporations that play the alliance role.</li>
<li><b>EVE Online.</b> One shared universe with a deep economy, but a downloaded client, and you fly a ship rather than run an empire from above.</li>
<li><b>Travian.</b> The same browser formula of resources, build queues and alliances, set in antiquity instead of space.</li>
<li><b>Swarm MMO.</b> A persistent shared galaxy in the browser with one resource, no build queue and attacks that land in seconds.</li>
</ul>

<h2>What carries over</h2>
<p>The habit that transfers best is border awareness. Planets changing colour near yours mean someone is expanding toward you, and the answer is the same as it always was: reinforce the ones you intend to hold and upgrade them. An upgrade costs ${b.upgradeCostPerLevel} &times; level&sup2; probes, so ${b.upgradeToLevel2} for level 2, ${b.upgradeToLevel3} for level 3, ${b.upgradeToLevel4} for level 4, up to level ${b.maxPlanetLevel}.</p>
<p>Clans work the way an alliance does. Members share vision, can reinforce each other's planets, and a galaxy counts as conquered when the clan between them holds every sun in it, which is what makes the black hole takeable.</p>
<p><a href="${PLAY_PATH}">Play</a> costs nothing and needs no account, so the cheapest way to find out whether the trade suits you is about five minutes.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "What are some games like OGame?",
          answer:
            "Astro Empires is the closest in structure: a browser space MMO with resources, research and slow fleets. Hades' Star and EVE Online keep the shared universe on phone and PC. Swarm MMO keeps the browser and the alliances and drops the build queues.",
        },
        {
          question: "Is Swarm MMO like OGame?",
          answer:
            "In structure yes: a persistent shared universe, production while you are offline, clans, and no client to install. In detail no: there are no build queues, one resource instead of four, and attacks land in seconds rather than hours.",
        },
        {
          question: "Does Swarm MMO have build queues and research like OGame?",
          answer: `No queues. Production is automatic and a planet's level sets its rate. There are technologies, bought with energy from suns you hold and running to level ${b.maxTechLevel}, arranged in one tree with prerequisites, and they are active as soon as you buy them.`,
        },
        {
          question: "Can I be attacked while I am offline?",
          answer:
            "Yes. The galaxy runs continuously and other players do not stop when you close the tab. Automation can defend and expand while you are away, and the log tells you what happened when you get back.",
        },
        {
          question: "Is there an end to a Swarm MMO universe?",
          answer: `Yes, and it is the win condition rather than a scheduled wipe. Hold every sun in a galaxy, take the black hole at its core, stockpile ${b.collapseThreshold} megaprobes and collapse it. Your prestige, energy, tech, credits and skins survive the collapse; the galaxy does not.`,
        },
      ],
      wikiLinks: ["clans", "energy-and-tech", "automation", "black-holes"],
    },
    {
      page: "like-travian",
      slug: "like-travian",
      nav: "Games like Travian",
      title: "Games Like Travian: 5 Browser Strategy Games" + SUFFIX,
      description:
        "Five games like Travian: Travian: Kingdoms, Tribal Wars, Ikariam, OGame and Swarm MMO, a free space MMO in the browser with no build queues.",
      heading: "Games like Travian",
      lead: "Tribal Wars and Ikariam are the closest to Travian. Swarm MMO keeps the persistent browser world and the alliance, moves it to space and speeds it up.",
      body: `
<p>Travian is one of the browser strategy games the genre grew up on: a village, four resources, a build queue, troops that march for hours, and an alliance that decides most of what happens on the server. Swarm MMO keeps the persistent shared world and the alliance, drops almost everything else, and moves it to space.</p>

<h2>Side by side</h2>
<table>
<thead><tr><th></th><th>Travian</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Setting</td><td>Villages in antiquity</td><td>Planets, suns and black holes</td></tr>
<tr><td>Resources</td><td>Wood, clay, iron, crop</td><td>Probes, and energy from suns</td></tr>
<tr><td>Build queue</td><td>Central to the game</td><td>None. Production is automatic</td></tr>
<tr><td>Units</td><td>Several tribes and unit types</td><td>One unit, the probe</td></tr>
<tr><td>Travel</td><td>Minutes to hours</td><td>Seconds, further across a galaxy border</td></tr>
<tr><td>Alliances</td><td>Alliances with diplomacy</td><td>Clans with ranks, shared vision and non-aggression pacts</td></tr>
<tr><td>End of a world</td><td>A Wonder of the World ends the round</td><td>A black hole collapse ends one galaxy</td></tr>
<tr><td>Paid currency</td><td>Gold, for speed-ups and production bonuses</td><td>Credits, for cosmetics and one interface panel</td></tr>
<tr><td>Install</td><td>Browser</td><td>Browser</td></tr>
</tbody>
</table>

<h2>What changes</h2>
<p>Travian is an economy game with a war on top. You plan fields, warehouses and troop production days ahead, and a successful attack is the end of a long chain of preparation. Swarm MMO has no economy to plan. Every planet produces probes at a rate set by its level, a level costs ${b.upgradeCostPerLevel} &times; level&sup2; probes, and the decisions are about where to send what you have.</p>
<p>The pace follows from that. A swarm crosses a galaxy in seconds, so a border can move while you watch. What takes days is the endgame: technology bought with energy from suns, ${b.techRunTotal} energy for a full run to level ${b.maxTechLevel}, and a galaxy collapse that needs every sun in it.</p>
<p>Both games end a world on purpose. In Travian a round ends when a Wonder of the World is finished, and the next server starts from zero. In Swarm MMO one galaxy ends when its black hole collapses, the rest of the universe carries on, and prestige, technology and credits stay on your account.</p>

<h2>What Swarm MMO does not have</h2>
<ul>
<li><b>No resource economy.</b> No fields, warehouses, merchants or crop upkeep.</li>
<li><b>No unit roster.</b> No tribes, scouts or siege. A fight is decided by how many probes arrive.</li>
<li><b>No hero, oases or artefacts.</b></li>
<li><b>Diplomacy is limited to pacts.</b> Clan members are allies, two clans can agree a non-aggression pact, and everyone else can be attacked.</li>
</ul>
<p>If the economy is what kept you in Travian, the <a href="/space-strategy-games/like-ogame">OGame comparison</a> covers the space game that keeps it. Swarm MMO suits the part of the habit that is about territory and the alliance.</p>

<h2>Other games like Travian</h2>
<ul>
<li><b>Travian: Kingdoms.</b> Travian's own second version, with kingdoms and governors on top of the familiar villages.</li>
<li><b>Tribal Wars.</b> A browser game of villages, resources, troops and tribes, close to Travian in almost every respect.</li>
<li><b>Ikariam.</b> A browser game set on islands, with resources, build queues and alliances, and a slower, more economic pace.</li>
<li><b>OGame.</b> The same structure in space: several resources, build queues and fleets that take hours.</li>
<li><b>Swarm MMO.</b> A persistent shared galaxy in the browser with one resource, one unit and attacks that land in seconds.</li>
</ul>

<h2>What carries over</h2>
<p>Reading the map. Planets changing colour near yours are the same signal as a neighbour's villages growing toward you, and the answer is the same: reinforce the ones you mean to keep, and upgrade them. Clans work like an alliance, and a galaxy is only won when the clan holds every sun in it.</p>
<p><a href="${PLAY_PATH}">Play</a> costs nothing and needs no account.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "What are some games like Travian?",
          answer:
            "Tribal Wars and Ikariam keep Travian's villages or islands, resources and build queues in the browser, and Travian: Kingdoms is its own second version. OGame moves the same structure to space. Swarm MMO keeps the shared world and the alliance with much less economy.",
        },
        {
          question: "Is Swarm MMO like Travian?",
          answer:
            "In structure: a persistent browser world shared by everyone, played in short visits, with alliances. In detail it is simpler: one resource, one unit, no build queue, and attacks that land in seconds.",
        },
        {
          question: "Does Swarm MMO run in rounds like a Travian server?",
          answer: `No fixed rounds. A galaxy ends when a player collapses its black hole, or when an ungarrisoned black hole goes unstable from day ${b.instabilityDays}. Other galaxies are unaffected, and your account keeps its prestige, technology, credits and skins.`,
        },
        {
          question: "Can money speed things up in Swarm MMO?",
          answer:
            "No. Credits buy skins, emotes, colours and the Command Center panel. They never buy probes, production, build time or combat strength.",
        },
        {
          question: "Is there a space game closer to Travian?",
          answer:
            'OGame keeps most of Travian\'s structure: several resources, build queues and fleets that take hours. The <a href="/space-strategy-games/like-ogame">OGame comparison</a> covers what Swarm MMO shares with it.',
        },
      ],
      wikiLinks: ["clans", "planets", "attacking", "black-holes"],
    },
    {
      page: "like-galcon",
      slug: "like-galcon",
      nav: "Games like Galcon",
      title: "Games Like Galcon: 5 Planet Conquest Games" + SUFFIX,
      description:
        "Five games like Galcon: Auralux, Eufloria, Mushroom Wars 2, State.io and Swarm MMO, which plays the same drag on a galaxy shared by every player.",
      heading: "Games like Galcon",
      lead: "Auralux and Eufloria are the closest to Galcon. Swarm MMO uses the same gesture on a galaxy shared with everyone instead of a private match.",
      body: `
<p>Galcon is the game that fixed the gesture: drag from a planet you own to one you want, and a share of what is sitting there flies over and fights. Swarm MMO uses the same gesture. What it changes is everything around it, which is a match rather than a mechanic.</p>

<h2>Side by side</h2>
<table>
<thead><tr><th></th><th>Galcon</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Core order</td><td>Drag between planets</td><td>Drag between planets</td></tr>
<tr><td>Length</td><td>A match, minutes long</td><td>No rounds, but a galaxy still ends</td></tr>
<tr><td>Opponents</td><td>A handful, or AI</td><td>Everyone in the galaxy at once</td></tr>
<tr><td>Map</td><td>Generated per match</td><td>One shared spiral galaxy, and more as they fill</td></tr>
<tr><td>Capacity</td><td>Planets cap out</td><td>No cap, and nothing decays</td></tr>
<tr><td>Progression</td><td>None between matches</td><td>Energy, technology, prestige on your account</td></tr>
<tr><td>Offline</td><td>Match ends</td><td>Production and automation continue</td></tr>
<tr><td>Winning</td><td>Hold the map</td><td>Collapse a galaxy's black hole</td></tr>
</tbody>
</table>

<h2>What the persistence changes</h2>
<p>In a match there is no such thing as saving up. Everything you have is either committed or wasted by the time the match ends. Swarm MMO has no capacity limit and nothing decays, so a planet can hold a stockpile indefinitely and waiting is a real strategy. A level-${b.maxPlanetLevel} planet adds ${b.maxPlanetLevel} probes a minute to that pile, every minute, whether or not you are there.</p>
<p>It also changes what a mistake costs. A lost match is over in minutes; a lost border is something you live next to. That cuts both ways, because a neighbour who overextends is a border you can move for the rest of the week.</p>
<p>Suns and black holes have no Galcon equivalent. A sun pays energy, energy buys technology, and probes sent at a sun convert at ${b.superProbeCost} to 1 into super-probes on arrival. Super-probes convert again at ${b.megaProbeCost} to 1 into megaprobes at a black hole, and ${b.collapseThreshold} megaprobes on a black hole you hold lets you collapse the galaxy.</p>

<h2>What Swarm MMO does not have</h2>
<ul>
<li><b>No matches.</b> There is nothing to queue for and no lobby. You spawn into the live map.</li>
<li><b>No AI opponents.</b> Neutral planets have garrisons, but nothing plays against you on purpose except other people.</li>
<li><b>No single-player campaign or puzzle mode.</b></li>
<li><b>No fixed match length.</b> If you want a game that finishes inside a tram ride, this is the wrong shape.</li>
</ul>
<p>Galcon itself is still the cleanest version of the short, self-contained form.</p>

<h2>Other games like Galcon</h2>
<ul>
<li><b>Auralux.</b> Suns produce units that cancel out one for one on contact. Short levels, mostly against AI, on phone and PC.</li>
<li><b>Eufloria.</b> A calm single-player game of seedlings sent between asteroids, on PC, console and mobile.</li>
<li><b>Mushroom Wars 2.</b> Units sent between buildings, with online matches against other players, on phone and PC.</li>
<li><b>State.io.</b> The same swipe between territories on a phone, in short levels against bots.</li>
<li><b>Swarm MMO.</b> The Galcon drag in the browser, on one persistent galaxy shared by every player.</li>
</ul>

<h2>Getting started from a Galcon habit</h2>
<p>The muscle memory transfers directly, and two habits need adjusting. Expand harder than a match would reward, because every planet you take compounds for as long as you hold it. And upgrade, which has no Galcon equivalent: ${b.upgradeCostPerLevel} &times; level&sup2; probes buys a level, so ${b.upgradeToLevel2} for level 2 and ${b.upgradeToLevel3} for level 3, and a higher level is a permanently higher rate rather than a one-off gain.</p>
<p><a href="${PLAY_PATH}">Play</a> in a browser, as a guest, without installing anything.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "What are some games like Galcon?",
          answer:
            "Auralux and Eufloria keep the short, self-contained form. Mushroom Wars 2 adds online matches, and State.io puts the swipe on a phone. Swarm MMO uses the same drag on a persistent galaxy shared by every player.",
        },
        {
          question: "Is Swarm MMO the same as Galcon?",
          answer:
            "The core order is the same: drag from your planet to a target and a share of your probes flies over. The difference is that the map is persistent and shared rather than a match, so production, upgrades and territory carry on between sessions.",
        },
        {
          question: "Are there short matches in Swarm MMO?",
          answer:
            "No. There are no rounds and no lobby. A galaxy does eventually end, collapsed by a player or left to go unstable, but a new one spawns right away and a visit itself can be as short as you like.",
        },
        {
          question: "Do planets cap out like they do in Galcon?",
          answer:
            "No. There is no capacity limit and nothing decays, so a planet can sit on an arbitrarily large stockpile. That makes saving up a genuine option rather than a waste.",
        },
        {
          question: "Can I play Swarm MMO against AI?",
          answer:
            "No. Neutral planets hold a garrison and have to be taken, but every opponent that acts against you is another player.",
        },
      ],
      wikiLinks: ["getting-started", "attacking", "planets", "suns"],
    },
    {
      page: "like-eufloria",
      slug: "like-eufloria",
      nav: "Games like Eufloria",
      title: "Games Like Eufloria: 4 Swarm Strategy Games" + SUFFIX,
      description:
        "Four games like Eufloria: Galcon, Auralux, Mushroom Wars 2 and Swarm MMO, which sends swarms between planets on a map shared with other players.",
      heading: "Games like Eufloria",
      lead: "Galcon and Auralux are the closest to Eufloria. Swarm MMO sends swarms between bodies in space against people instead of a campaign.",
      body: `
<p>Eufloria is a quiet single-player strategy game about seedlings. Trees on asteroids grow seedlings, you send the seedlings to other asteroids, and when enough arrive they take the asteroid and plant trees of their own. Swarm MMO runs on the same loop, with probes and planets, and puts it on a galaxy other players are fighting over.</p>

<h2>Side by side</h2>
<table>
<thead><tr><th></th><th>Eufloria</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Unit</td><td>Seedlings, grown by trees</td><td>Probes, produced by planets</td></tr>
<tr><td>Order</td><td>Send seedlings between asteroids</td><td>Drag probes between planets</td></tr>
<tr><td>Unit stats</td><td>Set by the asteroid they grew on</td><td>One unit; technology changes the numbers</td></tr>
<tr><td>Map</td><td>A level in a campaign</td><td>One persistent shared galaxy</td></tr>
<tr><td>Opponents</td><td>AI empires</td><td>Other players</td></tr>
<tr><td>Progression</td><td>Levels unlocked</td><td>Energy, technology and prestige on your account</td></tr>
<tr><td>Offline</td><td>Game paused</td><td>Production and automation continue</td></tr>
<tr><td>Platforms</td><td>PC, PlayStation, mobile</td><td>Any browser, desktop or mobile</td></tr>
</tbody>
</table>

<h2>What the shared map changes</h2>
<p>Eufloria can be patient because nothing hurries you. Swarm MMO keeps some of that patience: a planet can sit on a stockpile indefinitely and nothing decays. But the other side of the border is a person who also saves up. A level-${b.maxPlanetLevel} planet adds ${b.maxPlanetLevel} probes a minute whether you are online or not, and so does theirs.</p>
<p>Eufloria's trees have an equivalent in upgrades. A level costs ${b.upgradeCostPerLevel} &times; level&sup2; probes, so ${b.upgradeToLevel2} for level 2 and ${b.upgradeToLevel3} for level 3, and each level is a permanently higher rate. Suns take the place of the rarer asteroids: they convert probes into super-probes at ${b.superProbeCost} to 1 and pay energy that buys technology.</p>

<h2>What Swarm MMO does not have</h2>
<ul>
<li><b>No campaign or story.</b> You spawn into a live galaxy.</li>
<li><b>No AI opponents.</b> Neutral planets have garrisons, but nothing attacks you except other players.</li>
<li><b>No tree types.</b> Planets differ by level, not by what grows on them.</li>
<li><b>No pause.</b> The galaxy keeps running when you close the tab.</li>
</ul>
<p>If the calm of playing alone is what you want, Eufloria is still the better game for it. The <a href="/space-strategy-games/like-galcon">Galcon comparison</a> covers a faster relative from the same family.</p>

<h2>Other games like Eufloria</h2>
<ul>
<li><b>Galcon.</b> Ships sent between planets in short matches, against AI or online players, on PC and mobile.</li>
<li><b>Auralux.</b> Suns produce units that cancel out on contact, in short levels with a calm look close to Eufloria's.</li>
<li><b>Mushroom Wars 2.</b> Units sent between buildings, with a campaign and online matches, on phone and PC.</li>
<li><b>Swarm MMO.</b> Probes sent between planets in the browser, on a persistent galaxy shared with other players.</li>
</ul>

<h2>Getting started from Eufloria</h2>
<p>Expand earlier than you would against the AI. Every planet you take produces for as long as you hold it, and the neutral planets near your spawn go to whoever reaches them first. Keep a reserve on the planets at your border, because the attack you get is the one a player chose after looking at your garrison.</p>
<p><a href="${PLAY_PATH}">Play</a> in a browser, no install, no account.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "What are some games like Eufloria?",
          answer:
            "Galcon and Auralux use the same loop of units sent between bodies in short games. Mushroom Wars 2 adds a campaign and online matches. Swarm MMO plays the loop on a persistent galaxy against other players.",
        },
        {
          question: "Is Swarm MMO like Eufloria?",
          answer:
            "The core loop is the same: bodies produce units, and you send units to take more bodies. Swarm MMO has one unit type, and the map is a persistent galaxy shared with other players rather than a campaign level.",
        },
        {
          question: "Is Swarm MMO single-player?",
          answer:
            "No. Every opponent is another player, and there is no offline or AI mode.",
        },
        {
          question: "Is it as relaxed as Eufloria?",
          answer:
            "It is slow in places, because the endgame is measured in days and automation can run an empire between visits. It is not calm in the same way, since a neighbour can take planets while you are away.",
        },
        {
          question: "What replaces Eufloria's trees?",
          answer: `Planet levels. Upgrading a planet raises what it produces each minute, up to level ${b.maxPlanetLevel}.`,
        },
      ],
      wikiLinks: ["getting-started", "planets", "automation", "suns"],
    },
    {
      page: "like-auralux",
      slug: "like-auralux",
      nav: "Games like Auralux",
      title: "Games Like Auralux: 5 Planet Conquest Games" + SUFFIX,
      description:
        "Five games like Auralux: Galcon, Eufloria, Mushroom Wars 2, State.io and Swarm MMO, where units cancel out the same way on a map shared by every player.",
      heading: "Games like Auralux",
      lead: "Galcon and Eufloria are the closest to Auralux. Swarm MMO uses the same arithmetic of units against units on a map that never resets.",
      body: `
<p>Auralux strips real-time strategy down to very little: suns produce units, units wait around their sun until you send them somewhere, and when two colours meet they cancel out one for one. Swarm MMO plays by nearly the same arithmetic. What it changes is the size and lifetime of the map.</p>

<h2>Side by side</h2>
<table>
<thead><tr><th></th><th>Auralux</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Producers</td><td>Suns, upgraded by feeding them units</td><td>Planets, upgraded with probes up to level ${b.maxPlanetLevel}</td></tr>
<tr><td>Combat</td><td>Units cancel one for one</td><td>Probes cancel, adjusted by technology</td></tr>
<tr><td>Map</td><td>Fixed levels</td><td>One persistent shared galaxy</td></tr>
<tr><td>Opponents</td><td>AI on most maps</td><td>Other players</td></tr>
<tr><td>Length</td><td>Minutes per level</td><td>No rounds, but a galaxy still ends</td></tr>
<tr><td>Progression</td><td>Levels unlocked</td><td>Energy, technology and prestige on your account</td></tr>
<tr><td>Offline</td><td>Game paused</td><td>Production and automation continue</td></tr>
</tbody>
</table>

<h2>What the persistence changes</h2>
<p>An Auralux level rewards tempo: commit early, take the neutral suns, and the level is decided in a few minutes. In Swarm MMO the neutrals still go to whoever arrives first, but nothing ends when they are gone. Planets have no capacity and nothing decays, so a stockpile is a real asset, and a planet at the top level keeps producing ${b.maxPlanetLevel} probes a minute for as long as you hold it.</p>
<p>A tie goes to the defender, so taking a planet needs its garrison plus one, counted at arrival rather than at launch. When you drag from a single planet, the send dial works that number out for you.</p>
<p>Suns work differently here. Nothing orbits them waiting for orders: probes sent at a sun convert into super-probes at ${b.superProbeCost} to 1, and a sun you hold pays energy that buys technology.</p>

<h2>What Swarm MMO does not have</h2>
<ul>
<li><b>No levels or puzzles.</b> There is one live map and no designed scenario.</li>
<li><b>No AI opponents.</b> Every opponent is a person.</li>
<li><b>No short match.</b> A visit can be brief, but the game itself runs for days.</li>
</ul>
<p>Auralux and <a href="/space-strategy-games/like-galcon">Galcon</a> are the better choice for a self-contained game that finishes inside a bus ride.</p>

<h2>Other games like Auralux</h2>
<ul>
<li><b>Galcon.</b> Ships sent between planets in short matches, against AI or online players, on PC and mobile.</li>
<li><b>Eufloria.</b> Seedlings sent between asteroids in a calm single-player campaign.</li>
<li><b>Mushroom Wars 2.</b> Units sent between buildings, with online matches against other players.</li>
<li><b>State.io.</b> The same idea as a phone game, swiping troops between territories in short levels against bots.</li>
<li><b>Swarm MMO.</b> Probes that cancel out on contact, in the browser, on one persistent galaxy shared by every player.</li>
</ul>

<h2>Getting started from Auralux</h2>
<p>Take the neutrals fast, as you would in a level, then stop spending everything. Upgrading is where the long game is: ${b.upgradeCostPerLevel} &times; level&sup2; probes buys a level, so ${b.upgradeToLevel2} for level 2 and ${b.upgradeToLevel3} for level 3, and the planets you intend to hold are the ones to upgrade.</p>
<p><a href="${PLAY_PATH}">Play</a> in a browser as a guest.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "What are some games like Auralux?",
          answer:
            "Galcon and Eufloria are the closest, with units sent between bodies in short games. Mushroom Wars 2 adds online matches and State.io is the phone version of the idea. Swarm MMO plays it on a persistent galaxy shared by every player.",
        },
        {
          question: "Is Swarm MMO like Auralux?",
          answer:
            "The combat arithmetic is close: units from different sides cancel out, and whoever has more left holds the target. The map is a persistent galaxy shared with other players instead of a fixed level against AI.",
        },
        {
          question: "Can I play Swarm MMO offline?",
          answer:
            "No. Every planet is on a shared server map, so it needs a connection. Your planets do keep producing while you are disconnected.",
        },
        {
          question: "Is Swarm MMO multiplayer in real time?",
          answer:
            "Yes. Every player in a galaxy acts at the same time, and a defender can reinforce a planet while the swarm heading for it is still in flight.",
        },
        {
          question: "How long does a game of Swarm MMO take?",
          answer: `There are no matches. A galaxy lasts until someone collapses its black hole or it goes unstable from day ${b.instabilityDays}, and your account carries on into the next one.`,
        },
      ],
      wikiLinks: ["attacking", "planets", "suns", "energy-and-tech"],
    },
    {
      page: "like-state-io",
      slug: "like-state-io",
      nav: "Games like State.io",
      title: "Games Like State.io: Real Players in the Browser" + SUFFIX,
      description:
        "Four games like State.io: Galcon, Mushroom Wars 2, Auralux and Swarm MMO, which plays the same drag in the browser against real players, not bots.",
      heading: "Games like State.io",
      lead: "Galcon and Mushroom Wars 2 are the closest to State.io with online opponents. Swarm MMO uses the same drag against real players on a map that remembers.",
      body: `
<p>State.io and the mobile conquest games like it are built on one gesture: swipe from a territory you own to one you want, and troops march over and fight. Each level is a map against computer players and lasts a minute or two. Swarm MMO uses the same gesture on planets, against other people, on a map that does not reset.</p>

<h2>Side by side</h2>
<table>
<thead><tr><th></th><th>State.io</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Core order</td><td>Swipe from territory to territory</td><td>Drag from planet to planet</td></tr>
<tr><td>Opponents</td><td>Bots</td><td>Other players</td></tr>
<tr><td>Length</td><td>Levels, a minute or two each</td><td>No rounds, but a galaxy still ends</td></tr>
<tr><td>Map</td><td>A new map each level</td><td>One persistent shared galaxy</td></tr>
<tr><td>Upgrades</td><td>Bought between levels</td><td>Planet levels on the map, technology on your account</td></tr>
<tr><td>Offline</td><td>Nothing happens</td><td>Production and automation continue</td></tr>
<tr><td>Platform</td><td>Phone app</td><td>Any browser, phone or desktop</td></tr>
</tbody>
</table>

<h2>What real opponents change</h2>
<p>A bot attacks on a pattern. A player attacks the planet you left thin, while you are looking elsewhere, and remembers who did it to them. Most of the skill in Swarm MMO is reading what the colours near you are doing and keeping a garrison where it will be tested.</p>
<p>The map also keeps what you do. A planet you take stays yours until someone takes it back, produces probes each minute at its level, and can be upgraded for ${b.upgradeCostPerLevel} &times; level&sup2; probes, up to level ${b.maxPlanetLevel}. There is nothing to replay: the next session starts from wherever the last one left the map.</p>

<h2>What Swarm MMO does not have</h2>
<ul>
<li><b>No levels or stars.</b> There is one live map.</li>
<li><b>No bots to practise against.</b> Neutral planets hold a garrison, and every opponent is a person.</li>
<li><b>No offline mode.</b> The map lives on a server, so it needs a connection.</li>
<li><b>No two-minute game.</b> A visit can be that short, but the game itself goes on for days.</li>
</ul>

<h2>Other games like State.io</h2>
<ul>
<li><b>Galcon.</b> The original drag between planets, in short matches against AI or online players, on PC and mobile.</li>
<li><b>Mushroom Wars 2.</b> Units sent between buildings, with a campaign and online matches against other players, on phone and PC.</li>
<li><b>Auralux.</b> Suns produce units that cancel out on contact, in short levels mostly against AI.</li>
<li><b>Swarm MMO.</b> The same drag in a phone or desktop browser, against other players on one persistent galaxy.</li>
</ul>

<h2>Getting started from State.io</h2>
<p>The swipe carries over directly. Two things differ. You do not need to take the whole map to make progress, because every planet pays for as long as you hold it. And a planet left empty after an attack is an invitation to the player next to you, so send part of a garrison rather than all of it.</p>
<p><a href="${PLAY_PATH}">Play</a> in the browser on the same phone, as a guest.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "What are some games like State.io?",
          answer:
            "Galcon is the original drag between planets, and Mushroom Wars 2 has the same idea with online matches. Auralux keeps the short levels. Swarm MMO uses the drag against real players in the browser, on a map that does not reset.",
        },
        {
          question: "Is Swarm MMO like State.io?",
          answer:
            "The gesture is the same: drag from something you own to something you want, and your units go and fight. The opponents are real players, and the map is a persistent galaxy rather than a series of levels.",
        },
        {
          question: "Is there a Swarm MMO app?",
          answer:
            "There is nothing to get from an app store. It runs in mobile browsers, and adding it to the home screen installs it as a Progressive Web App.",
        },
        {
          question: "Can I play Swarm MMO against bots?",
          answer:
            "No. Neutral planets have garrisons that have to be beaten, but nothing plays against you except other players.",
        },
        {
          question: "Is Swarm MMO pay-to-win?",
          answer:
            "No. Credits buy skins, emotes, colours and the Command Center panel, never probes or combat strength, and quests and meteorites pay them out for free.",
        },
      ],
      wikiLinks: ["getting-started", "attacking", "controls", "planets"],
    },
    {
      page: "idle",
      slug: "idle",
      nav: "Idle space game",
      title: "Idle Space Games Like Swarm Simulator" + SUFFIX,
      description:
        "Swarm MMO produces probes offline, automates itself and resets through a galaxy collapse. Plus four other idle games, from Swarm Simulator to Paperclips.",
      heading: "Idle and incremental space games",
      lead: "Swarm MMO is an idle game with other players in it. Swarm Simulator and Universal Paperclips are the closest single-player ones.",
      body: `
<p>Swarm MMO has the three parts an incremental game is built from: a rate that grows, automation that removes the clicking, and a reset that pays for itself. It also has other players, who can take what the rate produced. If that last part is a dealbreaker, this is not the game, and the rest of the page will not change that.</p>

<h2>The rate</h2>
<p>Every planet you own produces probes each minute, at its level: level 1 makes 1, level ${b.maxPlanetLevel} makes ${b.maxPlanetLevel}. A level costs ${b.upgradeCostPerLevel} &times; level&sup2; probes, so ${b.upgradeToLevel2} for level 2, ${b.upgradeToLevel3} for level 3, ${b.upgradeToLevel4} for level 4. There is no capacity limit and nothing decays, so the pile only ever goes up unless you spend it or lose the planet.</p>
<p>Growth comes from two places at once: more planets, and higher levels on the ones you have. Suns add a third, paying energy that buys technology up to level ${b.maxTechLevel}, at a cost of ${b.techRunTotal} energy for a full run.</p>

<h2>The automation</h2>
<p>Clicking is optional past the first few minutes. A planet can be set to upgrade itself as soon as it can afford to, and to ship its probes at a threshold you pick between ${b.thresholdMin} and ${b.thresholdMax}, either to the nearest friendly sun or to a target you choose on the map. Suns do the same one step up, feeding super-probes to their galaxy's black hole.</p>
<p>The Command Center applies one of those settings across an entire empire in one action, in slices of up to ${b.commandBatchSize} planets, which is the difference between running fifty planets and running five hundred. It costs ${b.commandCentreCredits} credits for ${b.commandCentreDays} days, or ${b.commandCentreDayCredits} credits for a single day.</p>

<h2>The prestige layer</h2>
<p>A collapse is the reset. Hold every sun in a galaxy, capture the black hole at its core, stockpile ${b.collapseThreshold} megaprobes on it and collapse it. The galaxy is destroyed, your planets in it included, and every sun you own afterwards permanently produces more energy. Prestige, energy, technology levels, credits and skins live on the account and survive every collapse.</p>
<p>The conversion chain is what makes a collapse a project rather than a purchase: probes become super-probes at a sun at ${b.superProbeCost} to 1, super-probes become megaprobes at a black hole at ${b.megaProbeCost} to 1, and anything under one full unit arrives as nothing. Crossing a galaxy border costs a share of the swarm that falls as the target galaxy ages, and raises both floors along with it: everything for a spawn galaxy's first ${b.gracePeriodDays} days, which is how long the players who spawned into it have before anyone outside can reach them, then ${b.borderTollDecayPctPerDay} per cent less each day until the border is free by day ${b.borderTollOpenDays}. One galaxy always has no border at all, so there is somewhere to attack at full strength.</p>

<h2>Where it stops being an idle game</h2>
<ul>
<li><b>Your rate is contested.</b> Planets can be taken while you are offline. Automation defends and expands, but it does not guarantee anything.</li>
<li><b>The reset needs a whole galaxy.</b> A collapse is gated on holding every sun in it, so prestige is a conquest rather than a threshold you cross by waiting.</li>
<li><b>Numbers stay small.</b> Production is linear in level and there is no exponential scaling to watch, so if the appeal is watching a counter reach 1e30, this is not that.</li>
</ul>
<p>What it does share with the genre is that time spent away is not wasted, and that an empire big enough to be tedious is an empire you can automate.</p>

<h2>Other idle and incremental games</h2>
<ul>
<li><b>Swarm Simulator.</b> A free browser idle game about growing an insect swarm, larva by larva, with ascensions as its reset.</li>
<li><b>Universal Paperclips.</b> A free browser incremental that starts with paperclips and ends with probes spreading through space.</li>
<li><b>Cookie Clicker.</b> The best-known incremental, in the browser and on Steam, with heavenly chips as its prestige layer.</li>
<li><b>Antimatter Dimensions.</b> Layer after layer of resets, in the browser, on Steam and on mobile.</li>
</ul>
<p>All four are single-player. <a href="${PLAY_PATH}">Play</a> Swarm MMO in a browser, no install, no account.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "What are some other idle space games?",
          answer:
            "Universal Paperclips ends with probes spreading through space, and Swarm Simulator grows a swarm in the browser. Cookie Clicker and Antimatter Dimensions are the best-known incrementals. All of them are single-player; Swarm MMO is the one with other players.",
        },
        {
          question: "Is Swarm MMO an idle game?",
          answer:
            "Partly. Production and automation continue while you are offline and an empire can be run mostly hands-off, but it is player-versus-player, so what you leave running can be taken while you are away.",
        },
        {
          question: "Does Swarm MMO have prestige?",
          answer: `Yes. Collapsing a galaxy's black hole destroys that galaxy, your own holdings included, and permanently raises the energy every sun you own produces. It needs every sun in the galaxy and ${b.collapseThreshold} megaprobes on the black hole.`,
        },
        {
          question: "How much can be automated?",
          answer: `Planet upgrades, and sending probes at a threshold between ${b.thresholdMin} and ${b.thresholdMax} to the nearest friendly sun or a chosen target. Suns can feed their black hole the same way. Taking something nobody owns needs a target picked by hand, or the <a href="/wiki/command-center">Command Center</a>, which can point a whole empire at its nearest unclaimed neighbours in one action. A saved Command Center query can also run on a timer.`,
        },
        {
          question: "Do I lose progress when I stop playing?",
          answer:
            "Planets can be lost, but nothing on the account is. Prestige, energy, technology levels, credits and skins persist, and production continues while you are gone.",
        },
      ],
      wikiLinks: ["automation", "command-center", "prestige", "planets"],
    },
    {
      page: "like-universal-paperclips",
      slug: "like-universal-paperclips",
      nav: "Games like Universal Paperclips",
      title: "Games Like Universal Paperclips: 5 Incrementals" + SUFFIX,
      description:
        "Five games like Universal Paperclips: Swarm Simulator, A Dark Room, Cookie Clicker, Antimatter Dimensions and Swarm MMO, a multiplayer probe swarm game.",
      heading: "Games like Universal Paperclips",
      lead: "A Dark Room and Swarm Simulator are the closest to Universal Paperclips. Swarm MMO starts where its probe stage does, with other players' swarms in the way.",
      body: `
<p>Universal Paperclips starts with a button that makes one paperclip and ends with self-replicating probes converting the universe. Its last act is the part people remember: a probe count that grows on its own, and a universe of matter slowly turning into more of it. Swarm MMO starts roughly where that act does, with planets producing probes and probes taking more planets, and adds everyone else doing the same thing on the same map.</p>

<h2>Side by side</h2>
<table>
<thead><tr><th></th><th>Universal Paperclips</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Players</td><td>Single-player</td><td>Multiplayer, one shared galaxy</td></tr>
<tr><td>Growth</td><td>Exponential, into huge numbers</td><td>Linear in planet level, up to level ${b.maxPlanetLevel}</td></tr>
<tr><td>Probes</td><td>Self-replicating, with trust spent on their stats</td><td>Produced by planets; technology changes their numbers</td></tr>
<tr><td>Opposition</td><td>Drifters, late in the game</td><td>Other players, from the start</td></tr>
<tr><td>Automation</td><td>Unlocked through projects</td><td>Planet and sun automation, and the Command Center</td></tr>
<tr><td>Ending</td><td>A fixed ending after some hours</td><td>Collapse a galaxy's black hole, then carry on</td></tr>
<tr><td>Price</td><td>Free in the browser</td><td>Free in the browser</td></tr>
</tbody>
</table>

<h2>The incremental part</h2>
<p>Every planet you own produces probes each minute at its level. A level costs ${b.upgradeCostPerLevel} &times; level&sup2; probes, so ${b.upgradeToLevel2} for level 2, ${b.upgradeToLevel3} for level 3 and ${b.upgradeToLevel4} for level 4, and more planets and higher levels multiply each other. Suns add a second currency: they pay energy, which buys technology up to level ${b.maxTechLevel}, ${b.techRunTotal} energy for a full run.</p>
<p>Automation removes the clicking, much as Paperclips' projects do. A planet can upgrade itself when it can afford to and ship probes at a threshold between ${b.thresholdMin} and ${b.thresholdMax}, and the <a href="/wiki/command-center">Command Center</a> applies a setting to a whole empire at once.</p>

<h2>Where it is not Paperclips</h2>
<ul>
<li><b>The numbers stay small.</b> Production is linear in level, and no counter ever needs scientific notation.</li>
<li><b>The matter fights back.</b> Every planet near you belongs to someone or is guarded by a neutral garrison, and players can take back what you took.</li>
<li><b>There is no story.</b> No narrative stages and no ending text.</li>
<li><b>No Swarm Computing.</b> In Paperclips the drone swarm can be turned into extra computing power. Here the swarm only moves and fights.</li>
</ul>

<h2>The reset</h2>
<p>Collapsing a galaxy is the prestige layer. Hold every sun in it, capture the black hole, stockpile ${b.collapseThreshold} megaprobes on it and collapse it. The galaxy is destroyed with your planets in it, and every sun you own afterwards produces more energy for good. Probes become super-probes at a sun at ${b.superProbeCost} to 1, and super-probes become megaprobes at a black hole at ${b.megaProbeCost} to 1, so each megaprobe is ${b.probesPerMegaprobe} probes.</p>
<h2>Other games like Universal Paperclips</h2>
<ul>
<li><b>A Dark Room.</b> A free browser game that starts as a single button and keeps opening up, with a story told through its interface.</li>
<li><b>Swarm Simulator.</b> A free browser idle game about growing an insect swarm, with ascensions as its reset.</li>
<li><b>Cookie Clicker.</b> The best-known incremental, in the browser and on Steam.</li>
<li><b>Antimatter Dimensions.</b> An incremental built on layer after layer of resets, in the browser, on Steam and on mobile.</li>
<li><b>Swarm MMO.</b> Probes spreading through a galaxy in the browser, shared with other players.</li>
</ul>

<p>The <a href="/space-strategy-games/idle">idle games page</a> goes further into the automation and prestige side. <a href="${PLAY_PATH}">Play</a> in the browser, no account needed.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "What are some games like Universal Paperclips?",
          answer:
            "A Dark Room unfolds from a single button the same way, and Swarm Simulator grows a swarm in the browser. Cookie Clicker and Antimatter Dimensions are the classic incrementals. Swarm MMO is the multiplayer one, with probe swarms competing for a galaxy.",
        },
        {
          question: "Is Swarm MMO like Universal Paperclips?",
          answer:
            "It shares the late game: probes spreading through space and a count that grows without you. It is multiplayer, the numbers stay small, and there is no story.",
        },
        {
          question: "Can Swarm MMO be played idle?",
          answer:
            "Largely. Planets produce while you are offline, and automation can upgrade them and send probes on its own. Other players can still take what you leave running.",
        },
        {
          question: "Does Swarm MMO have an ending?",
          answer:
            "Each galaxy does: collapsing its black hole ends it and pays a permanent bonus. The game carries on in the other galaxies, and your prestige, technology and credits come with you.",
        },
        {
          question: "How much does Swarm MMO cost?",
          answer:
            "Nothing. Credits exist, but they buy cosmetics and one interface panel, never production.",
        },
      ],
      wikiLinks: ["automation", "command-center", "prestige", "black-holes"],
    },
  ];
}
