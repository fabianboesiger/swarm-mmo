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
    title: "Browser Space MMO & Strategy Games" + SUFFIX,
    description:
      "Swarm MMO is a free, browser-based space MMO with no install. See how it compares to tick-based empire builders and real-time territory games like OGame and Galcon.",
    heading: "Browser space MMO and strategy games",
    lead: "The two halves of the genre, the four questions that separate them, and where Swarm MMO sits.",
    introHtml: `
<p>Space strategy in a browser covers two fairly different kinds of game, and most of what people mean by "a game like the one I used to play" comes down to which of the two they mean.</p>

<h2>Two kinds of game</h2>
<p><b>Tick-based empire builders.</b> You hold a planet, queue buildings, wait for a mine to finish, and send fleets that arrive hours later. OGame is the reference point and most of the genre keeps its shape: several resources, a research tree, a build queue, an alliance to coordinate with. A session is a few minutes of setting queues, and the waiting happens whether or not you are watching.</p>
<p><b>Real-time territory games.</b> You drag units from one planet to another and the fight resolves on arrival, in seconds. Galcon is the reference point. Production is automatic, there is no queue, and the only decision is where to send what you already have. A session lasts as long as the match does.</p>
<p>Swarm MMO is the second shape running on the first shape's clock. Probes are the only resource and dragging is the only order you give, but the galaxy is persistent and shared: every swarm crosses a map other people are fighting over at the same time, which is what makes it a space MMO rather than a self-contained match.</p>

<h2>Four questions worth asking</h2>
<p>Screenshots in this genre all look alike. These are the differences that change how a game actually plays.</p>
<p><b>Does it run while you are away?</b> In Swarm MMO a planet at level L produces L probes a minute whether you are connected or not, up to level ${b.maxPlanetLevel}, and nothing decays. A planet can sit on a stockpile for a week. The same is true of everyone else's planets, so coming back to a smaller empire than you left is an ordinary outcome rather than a bug.</p>
<p><b>Can you buy strength?</b> Credits buy skins, emotes, colours and the Command Center panel, which starts at ${b.commandCentreDayCredits} credits for a single day, or ${b.commandCentreCredits} credits for ${b.commandCentreDays} days. They never buy probes, production or combat strength. Meteorites pay ${b.meteoriteReward} credits and the three starting quests pay ${b.questReward} each, so the currency is reachable without spending anything.</p>
<p><b>Does it end?</b> Plenty of browser strategy games run in rounds and wipe everyone at the end of each one. Swarm MMO has no rounds. It has a win condition: hold every sun in a galaxy, capture the black hole at its core, stockpile ${b.collapseThreshold} megaprobes on it, and collapse it. The collapse destroys that galaxy, your own planets included, and permanently raises the energy every sun you own produces afterwards. A galaxy can also end on its own: an ungarrisoned black hole goes unstable at day ${b.instabilityDays} and eventually collapses it with nobody paid.</p>
<p><b>Does it work on a phone?</b> Dragging, box-select and the radial menus were built for a touchscreen as well as a mouse, and the site can be added to a home screen as a Progressive Web App. There is no separate mobile version to be behind the desktop one.</p>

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
      page: "like-ogame",
      slug: "like-ogame",
      nav: "Games like OGame",
      title: "Games Like OGame" + SUFFIX,
      description:
        "What carries over from OGame to Swarm MMO and what does not: no build queues, one resource, fleets that arrive in seconds, and a galaxy that can actually be won.",
      heading: "Games like OGame",
      lead: "What carries over, what does not, and where else to look.",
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
<li><b>No research tree of that depth.</b> Technologies are a handful of tracks bought with energy, not a lattice with prerequisites.</li>
<li><b>No trade, market or expeditions.</b> Nothing is bought from another player and there is nowhere to send a fleet except at something.</li>
<li><b>No moons or debris fields.</b> A destroyed swarm leaves nothing behind.</li>
</ul>
<p>If those are the parts of OGame you liked, the closer alternatives are Hades' Star and Astro Empires, both of which keep the queues and the fleet detail. Swarm MMO is the wrong game for that itch and there is no point pretending otherwise.</p>

<h2>What carries over</h2>
<p>The habit that transfers best is border awareness. Planets changing colour near yours mean someone is expanding toward you, and the answer is the same as it always was: reinforce the ones you intend to hold and upgrade them. An upgrade costs ${b.upgradeCostPerLevel} &times; level&sup2; probes, so ${b.upgradeToLevel2} for level 2, ${b.upgradeToLevel3} for level 3, ${b.upgradeToLevel4} for level 4, up to level ${b.maxPlanetLevel}.</p>
<p>Clans work the way an alliance does. Members share vision, can reinforce each other's planets, and a galaxy counts as conquered when the clan between them holds every sun in it, which is what makes the black hole takeable.</p>
<p><a href="${PLAY_PATH}">Play</a> costs nothing and needs no account, so the cheapest way to find out whether the trade suits you is about five minutes.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "Is Swarm MMO like OGame?",
          answer:
            "In structure yes: a persistent shared universe, production while you are offline, clans, and no client to install. In detail no: there are no build queues, one resource instead of four, and attacks land in seconds rather than hours.",
        },
        {
          question: "Does Swarm MMO have build queues and research like OGame?",
          answer: `No queues. Production is automatic and a planet's level sets its rate. There are technologies, bought with energy from suns you hold and running to level ${b.maxTechLevel}, but they are a handful of tracks rather than a tree with prerequisites.`,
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
      page: "like-galcon",
      slug: "like-galcon",
      nav: "Games like Galcon",
      title: "Games Like Galcon" + SUFFIX,
      description:
        "Swarm MMO uses Galcon's drag-between-planets gesture in a persistent shared galaxy: no rounds, no capacity cap, thousands of players and a win condition.",
      heading: "Games like Galcon",
      lead: "The same gesture, on a galaxy shared with everyone instead of a private match.",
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
<p>Auralux and Eufloria are the closest games that keep the short, self-contained form. Galcon itself is still the cleanest version of it.</p>

<h2>Getting started from a Galcon habit</h2>
<p>The muscle memory transfers directly, and two habits need adjusting. Expand harder than a match would reward, because every planet you take compounds for as long as you hold it. And upgrade, which has no Galcon equivalent: ${b.upgradeCostPerLevel} &times; level&sup2; probes buys a level, so ${b.upgradeToLevel2} for level 2 and ${b.upgradeToLevel3} for level 3, and a higher level is a permanently higher rate rather than a one-off gain.</p>
<p><a href="${PLAY_PATH}">Play</a> in a browser, as a guest, without installing anything.</p>`,
      questionsHeading: "Questions",
      faq: [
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
      page: "idle",
      slug: "idle",
      nav: "Idle space game",
      title: "Idle & Incremental Space Games" + SUFFIX,
      description:
        "Swarm MMO produces probes offline, automates its own expansion, and uses a galaxy collapse as its prestige layer. It is also PvP, which most idle games are not.",
      heading: "Idle and incremental space games",
      lead: "What is idle about it, what is not, and what a prestige run looks like.",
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
<p>What it does share with the genre is that time spent away is not wasted, and that an empire big enough to be tedious is an empire you can automate. <a href="${PLAY_PATH}">Play</a> in a browser, no install, no account.</p>`,
      questionsHeading: "Questions",
      faq: [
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
  ];
}
