// The English landing page copy: the pitch, the fact strip, the scene captions, and the
// questions a player asks before pressing play.
//
// FAQ answers carry <a> tags and are injected raw by the page component; the questions and
// every other field here are rendered as text and escaped.
//
// JSX-free on purpose: the Playwright specs import LANDING_CONTENT, and they are
// transpiled by Playwright's own toolchain, which does not know about the Preact JSX
// runtime.
import { DISCORD_URL, PLAY_PATH } from "../../site.js";
import type { LandingContent, QuestionAnswer } from "../../types.js";

const TITLE = "Swarm MMO — Free Online Space Strategy Game";
const DESCRIPTION =
  "Swarm MMO is a free browser-based space MMO. Own planets, send probe swarms, and collapse a galaxy's black hole for permanent prestige.";

const FACTS = [
  { label: "Price", value: "Free to play" },
  { label: "Install", value: "None, play in your browser" },
  { label: "Account", value: "Optional" },
  { label: "World", value: "Persistent" },
];

const TILES = [
  {
    preset: "expand",
    label: "A home planet capturing the neutral planets around it",
    title: "Take the neutrals",
    description: "Capture neutral or enemy planets to increase your territory",
  },
  {
    preset: "sun",
    label: "Two players sending probes at a contested sun",
    title: "Hold a sun",
    description: "Capture suns to collect energy and upgrade your technology",
  },
  {
    preset: "blackhole",
    label: "Suns relaying super-probes into a black hole until it collapses",
    title: "Collapse the galaxy",
    description: "Collapse a black hole and destroy entire galaxies",
  },
];

/**
 * Questions a player asks before pressing play, not mechanics questions. Rendered as
 * the FAQ and as the FAQPage rich result from this one array.
 */
const FAQ: QuestionAnswer[] = [
  {
    question: "Is Swarm MMO free?",
    answer:
      'Yes, and there is nothing to install. Credits are an optional currency for skins, emotes, colours and the Command Center panel; they never grant probes, production or combat strength, and meteorites and quests hand them out for free. See <a href="/wiki/cosmetics">Credits &amp; Cosmetics</a>.',
  },
  {
    question: "Do I need an account?",
    answer:
      "No. Press play and you spawn as a guest. Linking an email with a magic link keeps your progress across devices and is required before you can spend credits; credits earned as a guest follow you into the account you sign into.",
  },
  {
    question: "What happens while I am offline?",
    answer:
      'Planets keep producing, automations keep firing, and other players keep attacking. Coming back to a smaller empire than you left is a normal outcome. See <a href="/wiki/automation">Automation</a>.',
  },
  {
    question: "How long does a galaxy last?",
    answer:
      'There are no rounds, and new galaxies spawn as the existing ones fill up. An individual galaxy does not last forever: its black hole eventually turns unstable and starts consuming its own garrison, and if that garrison runs out the galaxy collapses with nobody paid. <a href="/wiki/black-holes">Black Holes</a> has the timeline. Prestige, energy, tech levels, credits and skins live on your account and survive every collapse.',
  },
  {
    question: "Does it work on a phone?",
    answer:
      "Yes. It runs in any modern mobile browser, and dragging, Select mode and the radial menus all work on a touchscreen. Adding it to your home screen installs it as a Progressive Web App.",
  },
  {
    question: "Where do I learn the rest?",
    answer: `The <a href="/wiki">wiki</a> covers every mechanic with the actual numbers, and the <a href="${DISCORD_URL}" rel="noopener">Discord</a> is where clans recruit.`,
  },
];

// No balance figures in this copy: the landing page is a pitch, and the numbers live on
// the wiki. If one appears here, take a Balance the way content/en/wiki.ts does.
export const LANDING_CONTENT: LandingContent = {
  title: TITLE,
  description: DESCRIPTION,
  heroLeadHtml:
    "<b>Free online space strategy game.</b> Own planets, launch swarms of probes, and fight other players for a galaxy that keeps running while you are offline.",
  playNoteHtml: `No download, no sign-up. You spawn as a guest. <a href="${PLAY_PATH}?login=1">Log in instead</a>`,
  aboutHeading: "About the game",
  aboutHtml: `
<p>Swarm MMO is a browser-based <a href="/space-strategy-games/space-mmo">space MMO</a> with one resource and one gesture. Planets you own produce probes, and you drag probes at whatever you want to take. There is no build queue and no capacity limit: a planet can sit on a stockpile indefinitely, and nothing decays.</p>
<p>You spawn on a home planet surrounded by neutral ones, in a galaxy that also holds suns and a black hole at its core. Suns pay energy, energy pays for tech, and the black hole is the only win condition. Collapsing one destroys the whole galaxy, your own holdings included, and pays a permanent bonus in return.</p>`,
  questionsHeading: "Questions",
  guidesHeading: "Guides",
  guidesLeadHtml:
    'The wiki documents every mechanic with the numbers the code uses. If you got here from another game, the <a href="/space-strategy-games">genre pages</a> compare them side by side.',
  closerHeading: "Somebody is taking planets right now",
  closerHtml:
    'Free, in your browser, no sign-up. Or see who is ahead on the <a href="/leaderboard">leaderboard</a>.',
  facts: FACTS,
  tiles: TILES,
  faq: FAQ,
};
