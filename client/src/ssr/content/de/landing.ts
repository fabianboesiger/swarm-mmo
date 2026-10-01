// Der deutsche Text der Startseite: der Pitch, die Faktenleiste, die Bildunterschriften
// und die Fragen, die sich ein Spieler stellt, bevor er auf Spielen drückt.
//
// FAQ-Antworten enthalten <a>-Tags und werden roh eingesetzt; alle anderen Felder werden
// als Text gerendert und escaped, stehen hier also mit einem einfachen "&".
//
// Ohne JSX: die Playwright-Specs importieren LANDING_CONTENT.
import { DISCORD_URL, PLAY_PATH } from "../../site.js";
import type { LandingContent, QuestionAnswer } from "../../types.js";

const TITLE = "Swarm MMO — Kostenloses Weltraum-MMO im Browser";
const DESCRIPTION =
  "Swarm MMO ist ein kostenloses Weltraum-MMO im Browser. Besitze Planeten, schicke Sonden los und lass das Schwarze Loch einer Galaxie kollabieren.";

const FACTS = [
  { label: "Preis", value: "Kostenlos" },
  { label: "Installation", value: "Keine, spiele im Browser" },
  { label: "Konto", value: "Optional" },
  { label: "Welt", value: "Dauerhaft" },
];

const TILES = [
  {
    preset: "expand",
    label: "Ein Heimatplanet nimmt die neutralen Planeten um sich herum ein",
    title: "Nimm die Neutralen",
    description: "Nimm neutrale oder feindliche Planeten ein und vergrössere dein Gebiet",
  },
  {
    preset: "sun",
    label: "Zwei Spieler schicken Sonden auf eine umkämpfte Sonne",
    title: "Halte eine Sonne",
    description: "Nimm Sonnen ein, um Energie zu sammeln und deine Technologie aufzuwerten",
  },
  {
    preset: "blackhole",
    label: "Sonnen leiten Supersonden in ein Schwarzes Loch, bis es kollabiert",
    title: "Lass die Galaxie kollabieren",
    description: "Lass ein Schwarzes Loch kollabieren und zerstöre ganze Galaxien",
  },
];

/**
 * Fragen, die sich ein Spieler vor dem ersten Klick stellt, keine Mechanikfragen. Aus
 * diesem einen Array entstehen die FAQ auf der Seite und das FAQPage-Rich-Result.
 */
const FAQ: QuestionAnswer[] = [
  {
    question: "Ist Swarm MMO kostenlos?",
    answer:
      'Ja, und es gibt nichts zu installieren. Credits sind eine optionale Währung für Skins, Emotes, Farben und die Kommandozentrale; sie bringen nie Sonden, Produktion oder Kampfkraft, und Meteoriten und Quests verteilen sie gratis. Siehe <a href="/de/wiki/cosmetics">Credits &amp; Skins</a>.',
  },
  {
    question: "Brauche ich ein Konto?",
    answer:
      "Nein. Drück auf Spielen, und du startest als Gast. Eine verknüpfte E-Mail hält deinen Fortschritt über mehrere Geräte und ist nötig, bevor du Credits ausgeben kannst; als Gast verdiente Credits wandern mit in das Konto, in das du dich einloggst.",
  },
  {
    question: "Was passiert, während ich offline bin?",
    answer:
      'Planeten produzieren weiter, Automatiken feuern weiter, und andere Spieler greifen weiter an. Mit einem kleineren Reich zurückzukommen, als du verlassen hast, ist ein normaler Ausgang. Siehe <a href="/de/wiki/automation">Automatisierung</a>.',
  },
  {
    question: "Wie lange dauert eine Galaxie?",
    answer:
      'Es gibt keine Runden; neue Galaxien entstehen, sobald die bestehenden sich füllen. Von selbst hält eine Galaxie aber nicht ewig: Bleibt ihr Schwarzes Loch ohne Garnison, wird es irgendwann instabil und leert die Galaxie, ohne dass jemand ausgezahlt wird. Die genaue Zeitspanne steht bei <a href="/de/wiki/black-holes">Schwarze Löcher</a>. Prestige, Energie, Technologiestufen, Credits und Skins hängen an deinem Konto und überleben jeden Kollaps.',
  },
  {
    question: "Läuft das auf dem Handy?",
    answer:
      "Ja. Es läuft in jedem modernen mobilen Browser, und Ziehen, Rahmenauswahl und die Radialmenüs funktionieren auf dem Touchscreen. Auf den Startbildschirm gelegt, installiert es sich als Progressive Web App.",
  },
  {
    question: "Wo lerne ich den Rest?",
    answer: `Das <a href="/de/wiki">Wiki</a> deckt jede Mechanik mit den tatsächlichen Zahlen ab, und auf dem <a href="${DISCORD_URL}" rel="noopener">Discord</a> werben die Clans um Mitglieder.`,
  },
];

export const LANDING_CONTENT: LandingContent = {
  title: TITLE,
  description: DESCRIPTION,
  heroLeadHtml:
    "<b>Kostenloses Weltraumstrategiespiel im Browser.</b> Besitze Planeten, schick Schwärme aus Sonden los und kämpfe gegen andere Spieler um eine Galaxie, die weiterläuft, während du offline bist.",
  playNoteHtml: `Kein Download, keine Anmeldung. Du startest als Gast. <a href="${PLAY_PATH}?login=1&lang=de">Stattdessen einloggen</a>`,
  aboutHeading: "Über das Spiel",
  aboutHtml: `
<p>Swarm MMO ist ein <a href="/de/weltraum-strategiespiele/weltraum-mmo">Weltraum-MMO</a> im Browser mit einer Ressource und einer Geste. Planeten, die dir gehören, produzieren Sonden, und du ziehst Sonden auf alles, was du einnehmen willst. Es gibt keine Bauschlange und keine Kapazitätsgrenze: ein Planet kann beliebig lange auf einem Vorrat sitzen, und nichts verfällt.</p>
<p>Du startest auf einem Heimatplaneten, umgeben von neutralen Planeten, in einer Galaxie, die auch Sonnen und ein Schwarzes Loch im Kern hat. Sonnen zahlen Energie, Energie zahlt Technologie, und das Schwarze Loch ist die einzige Siegbedingung. Eines kollabieren zu lassen zerstört die ganze Galaxie, deinen eigenen Besitz eingeschlossen, und zahlt dafür einen dauerhaften Bonus.</p>`,
  questionsHeading: "Fragen",
  guidesHeading: "Anleitungen",
  guidesLeadHtml:
    'Das Wiki dokumentiert jede Mechanik mit den Zahlen, die der Code verwendet. Wer von einem anderen Spiel kommt, findet auf den <a href="/de/weltraum-strategiespiele">Genre-Seiten</a> den direkten Vergleich.',
  closerHeading: "Gerade jetzt nimmt jemand Planeten ein",
  closerHtml:
    'Kostenlos, im Browser, ohne Anmeldung. Oder schau auf der <a href="/de/leaderboard">Rangliste</a>, wer vorne liegt.',
  facts: FACTS,
  tiles: TILES,
  faq: FAQ,
};
