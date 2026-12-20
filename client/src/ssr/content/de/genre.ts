// Die deutschen Genre-Seiten: der Kategorie-Hub und die Vergleiche darunter.
//
// Sie antworten auf eine Suchanfrage, sie dokumentieren keine Mechanik. Wer hier landet,
// hat "spiele wie ogame" getippt, kennt das Spiel nicht und entscheidet in etwa zehn
// Sekunden, ob er weiterliest. Also: was das Spiel ist, ein ehrlicher Vergleich mit dem,
// wonach gesucht wurde, und klar gesagt, was es nicht kann.
//
// Anders als beim Wiki sind hier auch die Slugs übersetzt: eine Wiki-Seite erreicht man aus
// dem Site-Inneren, diese Seiten aus einem Suchfeld.
//
// Die Fliesstexte sind vertrauenswürdiges, von Hand geschriebenes HTML (absichtliche
// <b>/<table>) und werden roh eingesetzt. Alles andere wird als Text gerendert und escaped.
//
// Zahlen kommen ausschliesslich aus `b`. Interne Links tragen das /de-Präfix.
//
// Ohne JSX: die Playwright-Specs importieren dieses Modul.
import { PLAY_PATH } from "../../site.js";
import type { Balance } from "../numbers.js";
import type { GenreHubContent, GenrePage } from "../../types.js";

const SUFFIX = " — Swarm MMO";
const PLAY = `${PLAY_PATH}?lang=de`;

export function genreHub(b: Balance): GenreHubContent {
  return {
    segment: "weltraum-strategiespiele",
    // Query ownership, checked by keywordOwnership.test.ts: the hub owns the space MMO head
    // term since 82da813 (5 Oct 2026). Do not move it to the space-mmo article or the landing.
    title: "Weltraum-MMO und Strategiespiele im Browser" + SUFFIX,
    description:
      "Weltraum-MMOs im Vergleich: OGame, EVE Online, DarkOrbit und Swarm MMO nach Download, Tempo und dauerhafter Welt. Dazu Strategiespiele im Browser.",
    heading: "Weltraum-MMOs und Strategiespiele im Browser",
    lead: "Die zwei Hälften des Genres, die vier Fragen, die sie trennen, und wo Swarm MMO steht.",
    introHtml: `
<p>Weltraumstrategie im Browser umfasst zwei recht verschiedene Arten von Spiel, und wer "ein Spiel wie früher" sucht, meint meist genau eine davon.</p>

<h2>Zwei Arten von Spiel</h2>
<p><b>Aufbauspiele mit Bauschleife.</b> Du hältst einen Planeten, stellst Gebäude in die Warteschlange, wartest, bis eine Mine fertig ist, und schickst Flotten, die Stunden später ankommen. OGame ist der Bezugspunkt, und das halbe Genre behält seine Form: mehrere Rohstoffe, ein Forschungsbaum, eine Bauschleife, eine Allianz zum Absprechen. Eine Sitzung sind ein paar Minuten Warteschlangen füllen, und gewartet wird ohnehin, ob du zusiehst oder nicht.</p>
<p><b>Echtzeit-Eroberungsspiele.</b> Du ziehst Einheiten von einem Planeten zum nächsten, und der Kampf entscheidet sich bei der Ankunft, in Sekunden. Galcon ist der Bezugspunkt. Produktion läuft automatisch, es gibt keine Warteschlange, und die einzige Entscheidung ist, wohin du schickst, was du schon hast. Eine Sitzung dauert so lange wie die Partie.</p>
<p>Swarm MMO ist die zweite Form auf der Uhr der ersten. Sonden sind der einzige Rohstoff und Ziehen der einzige Befehl, aber die Galaxie ist dauerhaft und geteilt: jeder Schwarm überquert eine Karte, um die zur selben Zeit andere Leute kämpfen, was es zu einem <a href="/de/weltraum-strategiespiele/weltraum-mmo">Weltraum-MMO</a> macht und nicht zu einer abgeschlossenen Partie.</p>

<h2>Weltraum-MMOs im Überblick</h2>
<table>
<thead><tr><th>Spiel</th><th>Download</th><th>Tempo</th><th>Dauerhafte Welt</th></tr></thead>
<tbody>
<tr><td>OGame</td><td>Nein, Browser</td><td>Bauschleifen, Flotten brauchen Stunden</td><td>Ja, viele Universen</td></tr>
<tr><td>EVE Online</td><td>Ja, PC-Client</td><td>Flug und Kampf in Echtzeit</td><td>Ja, ein gemeinsamer Server</td></tr>
<tr><td>DarkOrbit</td><td>Ja, Spiel-Client</td><td>Schiffskampf in Echtzeit</td><td>Ja, viele Server</td></tr>
<tr><td>Swarm MMO</td><td>Nein, Browser und Handy</td><td>Schwärme in Echtzeit, keine Bauschleife</td><td>Ja, Galaxien ohne Runden</td></tr>
</tbody>
</table>
<p>Der <a href="/de/weltraum-strategiespiele/wie-ogame">OGame-Vergleich</a> geht die erste Zeile im Detail durch.</p>

<h2>Vier Fragen, die sich lohnen</h2>
<p>Screenshots sehen in diesem Genre alle gleich aus. Das hier sind die Unterschiede, die das Spielgefühl wirklich verändern.</p>
<p><b>Läuft es weiter, während du weg bist?</b> In Swarm MMO produziert ein Planet auf Stufe L jede Minute L Sonden, ob du verbunden bist oder nicht, bis Stufe ${b.maxPlanetLevel}, und nichts verfällt. Ein Planet kann eine Woche auf seinem Vorrat sitzen. Für die Planeten aller anderen gilt dasselbe, mit weniger zurückzukommen, als man verlassen hat, ist also normal und kein Fehler.</p>
<p><b>Kann man Stärke kaufen?</b> Credits kaufen Skins, Emotes, Farben und das Panel der Kommandozentrale, das ab ${b.commandCentreDayCredits} Credits für einen einzelnen Tag oder ${b.commandCentreCredits} Credits für ${b.commandCentreDays} Tage kostet. Sie kaufen nie Sonden, Produktion oder Kampfkraft. Ein Meteorit bringt ${b.meteoriteReward} Credits und die ${b.questCount} Quests zusammen ${b.questCreditsTotal} Credits, die Währung ist also ohne Geld erreichbar.</p>
<p><b>Hört es auf?</b> Viele Browser-Strategiespiele laufen in Runden und löschen am Ende jeder Runde alles. Swarm MMO hat keine Runden. Es hat eine Siegbedingung: halte jede Sonne einer Galaxie, nimm das Schwarze Loch in ihrem Kern ein, häufe dort ${b.collapseThreshold} Megasonden an und lass es kollabieren. Der Kollaps zerstört diese Galaxie samt deinen eigenen Planeten und erhöht dauerhaft die Energie, die danach jede Sonne in deinem Besitz produziert. Eine Galaxie kann auch von selbst enden: Ein Schwarzes Loch ohne Garnison wird an Tag ${b.instabilityDays} instabil und lässt die Galaxie irgendwann kollabieren, ohne dass jemand ausgezahlt wird.</p>
<p><b>Läuft es auf dem Handy?</b> Ziehen, Auswahlmodus und die Radialmenüs sind für Touch genauso gebaut wie für die Maus, und die Seite lässt sich als Progressive Web App auf den Startbildschirm legen. Es gibt keine separate Mobilversion, die der Desktop-Version nachhinkt.</p>

<h2>Wo die Zahlen stehen</h2>
<p>Jede Zahl auf dieser Seite kommt aus den Konstanten des Spiels selbst. Den Rest dokumentiert das <a href="/de/wiki">Wiki</a>: Produktion und Upgrade-Kosten unter <a href="/de/wiki/planets">Planeten</a>, wie ein Kampf ausgeht unter <a href="/de/wiki/attacking">Angriff &amp; Einnahme</a>, und den ganzen Weg zum Kollaps unter <a href="/de/wiki/black-holes">Schwarze Löcher</a>.</p>`,
    comparisonsHeading: "Wenn du etwas anderes gespielt hast",
    questionsHeading: "Fragen",
    guidesHeading: "Anleitungen",
    guidesLeadHtml:
      'Das Wiki dokumentiert jede Mechanik mit den Zahlen, die der Code benutzt. <a href="/de/wiki">Alle Themen</a>.',
    faq: [
      {
        question: "Was ist das beste Weltraum-Strategiespiel im Browser?",
        answer:
          'Darauf gibt es keine einzelne Antwort, weil das Genre in langsame Aufbauspiele und schnelle Eroberungsspiele zerfällt und die zwei verschiedenen Leuten liegen. Wer Warteschlangen, Forschung und Flotten mit Stunden Flugzeit will, ist bei der OGame-Familie richtig. Wer eine Art Befehl geben und in Sekunden sehen will, was daraus wird, ist bei Swarm MMO oder Galcon näher dran. Der <a href="/de/weltraum-strategiespiele/wie-ogame">OGame-Vergleich</a> nennt die Unterschiede.',
      },
      {
        question: "Sind Browser-Strategiespiele immer Pay-to-win?",
        answer:
          "Viele sind es, und zwar in dem konkreten Sinn, dass Geld Produktion oder Bautempo kauft. Es lohnt sich, vor der ersten investierten Stunde nachzusehen, was die Währung eines Spiels tatsächlich kann. In Swarm MMO kaufen Credits Kosmetik und ein Interface-Panel, und nichts, was einen Kampf entscheidet.",
      },
      {
        question: "Muss ich für Swarm MMO etwas installieren?",
        answer:
          "Nein. Es läuft in jedem modernen Browser am Rechner und auf dem Handy, und du startest als Gast ohne Konto. Eine verknüpfte E-Mail hält deinen Fortschritt über mehrere Geräte.",
      },
      {
        question: "Wie lange dauert eine Sitzung?",
        answer:
          "So lange du willst. Einen Schwarm losschicken und ankommen sehen dauert unter einer Minute, und Automatisierung hält ein Reich zwischen Sitzungen zusammen. Das Endgame rechnet in Tagen, nicht in Minuten.",
      },
    ],
  };
}

export function genrePages(b: Balance): GenrePage[] {
  return [
    {
      page: "space-mmo",
      slug: "weltraum-mmo",
      nav: "Kostenloses Weltraum-MMO",
      // Query ownership, checked by keywordOwnership.test.ts: this article takes the
      // shared-galaxy angle so it does not compete with the hub or the landing page. 2db5eb9
      // gave it the landing title and both pages slipped; do not repeat that.
      title: "Weltraum-MMO mit einer gemeinsamen Galaxie" + SUFFIX,
      description:
        "Eine dauerhafte Galaxie für alle Spieler, direkt im Browser: Clans, eine Live-Rangliste, ohne Download und ohne Konto. Kostenlos spielbar.",
      heading: "Weltraum MMO kostenlos im Browser",
      lead: "Was daran massiv multiplayer ist, wie eine Sitzung aussieht, und was es kostet.",
      body: `
<p>Swarm MMO ist ein kostenloses Weltraum-MMO im Browser: ein Echtzeit-Strategiespiel in einer Spiralgalaxie. Alle Spieler sind zur selben Zeit auf derselben Karte, die Karte läuft weiter, auch wenn niemand hinschaut, und was du einnimmst, bleibt deins, bis es dir jemand wieder wegnimmt. Es läuft in einem Browser-Tab am Rechner oder auf dem Handy.</p>

<h2>Was es zu einem MMO macht</h2>
<ul>
<li><b>Eine geteilte Welt.</b> Es gibt keine Instanzen, Lobbys oder private Partien. Du startest in eine laufende Galaxie neben anderen Spielern, und neue Galaxien öffnen, sobald sich die bestehenden füllen.</li>
<li><b>Dauerhaftigkeit.</b> Ein Planet auf Stufe L produziert jede Minute L Sonden, ob du online bist oder nicht, bis Stufe ${b.maxPlanetLevel}. Für die Planeten aller anderen gilt dasselbe, die Karte ändert sich also, während du weg bist.</li>
<li><b>Clans.</b> Mitglieder verstärken die Planeten der anderen, statt sie anzugreifen, teilen einen Clan-Chat, und eine Galaxie gilt als gehalten, wenn der Clan zusammen jede Sonne darin besitzt.</li>
<li><b>Eine öffentliche Rangliste.</b> Die <a href="/de/leaderboard">Rangliste</a> reiht Spieler und Clans nach insgesamt verdienter Energie.</li>
</ul>

<h2>Sonden, keine Raumschiffe</h2>
<p>Es gibt eine Einheit: die Sonde. Sonden sind, was Planeten produzieren, was du schickst und was kämpft. Es gibt keine Schiffsklassen, keine Flotte zusammenzustellen und nichts zu steuern. Du ziehst von einem eigenen Planeten auf ein Ziel, wählst, wie viele Sonden mitgehen, und sie fliegen als Schwarm hinüber. Bei der Ankunft kämpfen sie gegen die Garnison, und bleiben mehr von deinen übrig als von ihren, gehört dir der Planet.</p>
<p>Zwei grössere Einheiten entstehen durch Umwandlung von Sonden. Eine Sonne macht aus ${b.superProbeCost} Sonden eine Supersonde, und ein Schwarzes Loch macht aus ${b.megaProbeCost} Supersonden eine Megasonde. Das Endgame wird in diesen bezahlt.</p>

<h2>Eine typische Sitzung</h2>
<p>Öffne den Tab, lies im Log nach, was passiert ist, während du weg warst, und entscheide, wohin du schickst, was deine Planeten produziert haben. Einen neutralen Planeten einzunehmen dauert unter einer Minute. Automatisierung kann Planeten aufwerten und Sonden von selbst losschicken, eine Sitzung kann also aus zwei Minuten Grenzkontrolle bestehen oder aus einem Abend, an dem du ins Gebiet eines Nachbarn vordringst.</p>

<h2>Was es kostet</h2>
<p>Nichts. Für den Start braucht es weder Download noch Konto: du startest als Gast und kannst später eine E-Mail verknüpfen, um dein Reich über mehrere Geräte zu behalten. Credits kaufen Skins, Emotes, Farben und das Panel der Kommandozentrale, nie Sonden oder Kampfkraft. Ein Meteorit bringt ${b.meteoriteReward} Credits und die ${b.questCount} Quests zusammen ${b.questCreditsTotal} Credits, Credits lassen sich also im Spiel verdienen.</p>

<h2>Wie eine Galaxie endet</h2>
<p>Jede Galaxie lässt sich gewinnen. Halte jede Sonne darin, nimm das Schwarze Loch in ihrem Kern ein, häufe dort ${b.collapseThreshold} Megasonden an und lass es kollabieren. Der Kollaps zerstört die Galaxie samt deinen eigenen Planeten und erhöht dauerhaft die Energie, die danach jede Sonne in deinem Besitz produziert. Prestige, Technologie, Credits und Skins bleiben auf dem Konto, und es gibt immer eine weitere Galaxie zum Starten.</p>
<p><a href="${PLAY}">Spielen</a> im Browser, als Gast.</p>`,
      questionsHeading: "Fragen",
      faq: [
        {
          question: "Ist Swarm MMO kostenlos spielbar?",
          answer:
            "Ja, komplett. Credits sind optional, kaufen Kosmetik und ein Interface-Panel, und lassen sich im Spiel verdienen, ohne zu bezahlen.",
        },
        {
          question: "Hat Swarm MMO Raumschiffe?",
          answer:
            "Keine Schiffsklassen. Die Einheit ist die Sonde, und Sonden bewegen sich als Schwarm: von einem eigenen Planeten auf ein Ziel ziehen, und die gewählten Sonden fliegen hin. Ein Schwarm übernimmt die Rolle, die in anderen Weltraum-MMOs eine Flotte hat, mit einer Einheitenart und nichts zusammenzustellen.",
        },
        {
          question: "Kann ich mit Freunden spielen?",
          answer:
            "Ja. Gründe einen Clan oder tritt einem bei: Clanmitglieder verstärken sich, statt sich anzugreifen, und ein Clan kann eine Galaxie einnehmen, an der ein Einzelspieler scheitert. Einen Clan zu gründen oder ihm beizutreten braucht eine bestätigte E-Mail.",
        },
        {
          question: "Was passiert mit meinen Planeten, wenn ich mich abmelde?",
          answer:
            "Sie produzieren weiter und lassen sich angreifen. Automatisierung kann weiter aufwerten und Sonden losschicken, während du weg bist, und das Log zeigt, was passiert ist, wenn du zurückkommst.",
        },
      ],
      wikiLinks: ["getting-started", "clans", "black-holes", "cosmetics"],
    },
    {
      page: "like-ogame",
      slug: "wie-ogame",
      nav: "Spiele wie OGame",
      title: "Spiele wie OGame im Browser, ohne Bauschleife" + SUFFIX,
      description:
        "Fünf Spiele wie OGame: Astro Empires, Hades' Star, EVE Online, Travian und Swarm MMO, ein kostenloses Browser-Weltraum-MMO ohne Bauschleife.",
      heading: "Spiele wie OGame",
      lead: "Am nächsten an OGame sind Astro Empires und Hades' Star. Swarm MMO behält das geteilte Universum und die Allianzen und lässt die Bauschleifen weg.",
      body: `
<p>Wer OGame verlässt, sucht anderswo meist dieselben vier Dinge: ein Universum, das weiterläuft, während man ausgeloggt ist, eine Allianz zum Mitziehen, Angriffe mit echter Flugzeit, und nichts zu installieren. Swarm MMO hat alle vier. In fast jeder anderen Hinsicht ist es das kleinere und gröbere Spiel, und das ist die ehrliche Kurzfassung.</p>

<h2>Nebeneinander</h2>
<table>
<thead><tr><th></th><th>OGame</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Rohstoffe</td><td>Metall, Kristall, Deuterium, Energie</td><td>Sonden, und Energie aus Sonnen</td></tr>
<tr><td>Bauschleife</td><td>Kern des Spiels</td><td>Keine. Produktion läuft automatisch</td></tr>
<tr><td>Produktion offline</td><td>Ja</td><td>Ja, auf der höchsten Stufe ${b.maxPlanetLevel} Sonden pro Minute</td></tr>
<tr><td>Flugzeit</td><td>Minuten bis Stunden</td><td>Sekunden, mehr über eine Galaxiengrenze</td></tr>
<tr><td>Kampf</td><td>Flottenmischung, Runden, Trümmer</td><td>Der grössere Schwarm gewinnt, der Rest hält den Planeten</td></tr>
<tr><td>Bündnisse</td><td>Allianzen mit Rängen</td><td>Clans mit Rängen und geteilter Sicht</td></tr>
<tr><td>Ende</td><td>Endlos</td><td>Das Schwarze Loch einer Galaxie kollabieren lassen</td></tr>
<tr><td>Sitzung</td><td>Minuten, mehrmals am Tag</td><td>Minuten, oder automatisiert zwischen Besuchen</td></tr>
<tr><td>Installation</td><td>Browser</td><td>Browser</td></tr>
</tbody>
</table>

<h2>Was wirklich anders ist</h2>
<p>OGames Tiefe liegt in der Vorbereitung. Du entscheidest, was du baust, in welcher Reihenfolge, gegen welchen Nachbarn, und ein Raid ist die Auszahlung eines Plans von vor drei Tagen. Diese Maschinerie fehlt Swarm MMO ganz. Jeder Planet produziert dasselbe, jeder Befehl ist derselbe Befehl, und entschieden wird über wo und wann, nicht über was.</p>
<p>Der zweite Unterschied ist die Uhr. Ein Schwarm landet in Sekunden, eine Grenze kann sich also verschieben, während du zusiehst. Die langsame Uhr steckt woanders: Technologie wird mit Energie aus Sonnen gekauft, läuft bis Stufe ${b.maxTechLevel}, und ein vollständiger Durchlauf kostet ${b.techRunTotal} Energie, also ein Ziel für Tage. Eine Galaxiengrenze zu überqueren kostet einen Anteil des Schwarms, der von der Gegenseite abhängt, bis hin zum ganzen Schwarm gegen eine Galaxie, die noch in ihren ersten ${b.gracePeriodDays} Tagen steht; die Karte hat also echte Entfernungen, obwohl nichts stundenlang fliegt.</p>

<h2>Was Swarm MMO nicht hat</h2>
<ul>
<li><b>Keine Spionage.</b> Du siehst, was auf einem Planeten steht, wenn er in deiner Sicht liegt; es gibt keine Spionagesonden und nichts zu verbergen.</li>
<li><b>Keine Flottenmischung.</b> Es gibt eine Einheit. Ein Kampf entscheidet sich daran, wie viele ankommen, nicht was ankommt.</li>
<li><b>Keine Forschungswarteschlange.</b> Technologien sind ein Baum aus Sonden-Technologien, Basis-Technologien und Feldeffekten, gekauft mit Energie und sofort aktiv.</li>
<li><b>Keinen Handel, keinen Markt, keine Expeditionen.</b> Nichts wird von anderen Spielern gekauft, und es gibt keinen Ort, an den man eine Flotte schickt, ausser auf etwas.</li>
<li><b>Keine Monde und keine Trümmerfelder.</b> Ein zerstörter Schwarm lässt nichts zurück.</li>
</ul>
<p>Wenn genau das die Teile von OGame waren, die dir gefallen haben, liegen Hades' Star und Astro Empires näher; beide behalten die Warteschlangen und die Flottendetails. Für dieses Bedürfnis ist Swarm MMO das falsche Spiel, und es hat keinen Sinn, das anders darzustellen.</p>

<h2>Weitere Spiele wie OGame</h2>
<ul>
<li><b>Astro Empires.</b> Ein Browser-Weltraum-MMO mit Basen, mehreren Rohstoffen, Forschung und Flotten, die echte Flugzeit brauchen. Im Aufbau am nächsten an OGame.</li>
<li><b>Hades' Star.</b> Weltraumstrategie auf Handy und PC, mit Kolonien, Handelsrouten und Konzernen, die die Rolle der Allianz übernehmen.</li>
<li><b>EVE Online.</b> Ein gemeinsames Universum mit tiefer Wirtschaft, aber mit heruntergeladenem Client, und du fliegst ein Schiff, statt ein Reich von oben zu führen.</li>
<li><b>Travian.</b> Dieselbe Browserformel aus Rohstoffen, Bauschleifen und Allianzen, nur in der Antike statt im Weltraum.</li>
<li><b>Swarm MMO.</b> Eine dauerhafte, geteilte Galaxie im Browser mit einem Rohstoff, ohne Bauschleife und mit Angriffen, die in Sekunden landen.</li>
</ul>

<h2>Was mitkommt</h2>
<p>Die Gewohnheit, die am besten überträgt, ist der Blick auf die Grenze. Planeten, die neben deinen die Farbe wechseln, bedeuten, dass jemand in deine Richtung wächst, und die Antwort ist dieselbe wie immer: verstärke die, die du halten willst, und werte sie auf. Ein Upgrade kostet ${b.upgradeCostPerLevel} &times; Stufe&sup2; Sonden, also ${b.upgradeToLevel2} für Stufe 2, ${b.upgradeToLevel3} für Stufe 3, ${b.upgradeToLevel4} für Stufe 4, bis Stufe ${b.maxPlanetLevel}.</p>
<p>Clans funktionieren wie eine Allianz. Mitglieder teilen die Sicht, können die Planeten der anderen verstärken, und eine Galaxie gilt als erobert, wenn der Clan zusammen jede Sonne darin hält. Genau das macht das Schwarze Loch einnehmbar.</p>
<p><a href="${PLAY}">Spielen</a> kostet nichts und braucht kein Konto, die günstigste Art herauszufinden, ob dir der Tausch passt, sind also etwa fünf Minuten.</p>`,
      questionsHeading: "Fragen",
      faq: [
        {
          question: "Welche Spiele sind wie OGame?",
          answer:
            "Astro Empires ist im Aufbau am nächsten: ein Browser-Weltraum-MMO mit Rohstoffen, Forschung und langsamen Flotten. Hades' Star und EVE Online behalten das gemeinsame Universum auf Handy und PC. Swarm MMO behält den Browser und die Allianzen und lässt die Bauschleifen weg.",
        },
        {
          question: "Ist Swarm MMO wie OGame?",
          answer:
            "Im Aufbau ja: ein dauerhaftes geteiltes Universum, Produktion während du offline bist, Clans, und kein Client zu installieren. Im Detail nein: es gibt keine Bauschleife, einen Rohstoff statt vier, und Angriffe landen in Sekunden statt in Stunden.",
        },
        {
          question: "Hat Swarm MMO Bauschleife und Forschung wie OGame?",
          answer: `Keine Warteschlangen. Produktion läuft automatisch, und die Stufe eines Planeten bestimmt seine Rate. Technologien gibt es, gekauft mit Energie aus Sonnen in deinem Besitz und bis Stufe ${b.maxTechLevel}, angeordnet in einem Baum mit Voraussetzungen, und sie wirken, sobald du sie kaufst.`,
        },
        {
          question: "Kann ich angegriffen werden, während ich offline bin?",
          answer:
            "Ja. Die Galaxie läuft durchgehend, und andere Spieler hören nicht auf, wenn du den Tab schliesst. Automatisierung kann verteidigen und expandieren, während du weg bist, und das Log sagt dir hinterher, was passiert ist.",
        },
        {
          question: "Hat ein Swarm-MMO-Universum ein Ende?",
          answer: `Ja, und es ist die Siegbedingung, keine geplante Löschung. Halte jede Sonne einer Galaxie, nimm das Schwarze Loch in ihrem Kern, häufe ${b.collapseThreshold} Megasonden an und lass es kollabieren. Prestige, Energie, Technologie, Credits und Skins überstehen den Kollaps; die Galaxie nicht.`,
        },
      ],
      wikiLinks: ["clans", "energy-and-tech", "automation", "black-holes"],
    },
    {
      page: "like-travian",
      slug: "wie-travian",
      nav: "Spiele wie Travian",
      title: "Spiele wie Travian: 5 Browser-Strategiespiele" + SUFFIX,
      description:
        "Fünf Spiele wie Travian: Travian: Kingdoms, Tribal Wars, Ikariam, OGame und Swarm MMO, ein kostenloses Weltraum-MMO im Browser ohne Bauschleife.",
      heading: "Spiele wie Travian",
      lead: "Am nächsten an Travian sind Tribal Wars und Ikariam. Swarm MMO behält die dauerhafte Browserwelt und die Allianz, verlegt sie ins All und beschleunigt sie.",
      body: `
<p>Travian ist eines der Browser-Strategiespiele, mit denen das Genre gross geworden ist: ein Dorf, vier Rohstoffe, eine Bauschleife, Truppen, die stundenlang marschieren, und eine Allianz, die das meiste entscheidet, was auf dem Server passiert. Swarm MMO behält die dauerhafte, geteilte Welt und die Allianz, lässt fast alles andere weg und verlegt es ins All.</p>

<h2>Nebeneinander</h2>
<table>
<thead><tr><th></th><th>Travian</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Schauplatz</td><td>Dörfer in der Antike</td><td>Planeten, Sonnen und Schwarze Löcher</td></tr>
<tr><td>Rohstoffe</td><td>Holz, Lehm, Eisen, Getreide</td><td>Sonden, und Energie aus Sonnen</td></tr>
<tr><td>Bauschleife</td><td>Kern des Spiels</td><td>Keine. Produktion läuft automatisch</td></tr>
<tr><td>Einheiten</td><td>Mehrere Völker und Einheitentypen</td><td>Eine Einheit, die Sonde</td></tr>
<tr><td>Reisezeit</td><td>Minuten bis Stunden</td><td>Sekunden, mehr über eine Galaxiengrenze</td></tr>
<tr><td>Bündnisse</td><td>Allianzen mit Diplomatie</td><td>Clans mit Rängen, geteilter Sicht und Nichtangriffspakten</td></tr>
<tr><td>Ende einer Welt</td><td>Ein Weltwunder beendet die Runde</td><td>Der Kollaps eines Schwarzen Lochs beendet eine Galaxie</td></tr>
<tr><td>Bezahlte Währung</td><td>Gold, für Beschleunigungen und Produktionsboni</td><td>Credits, für Kosmetik und ein Interface-Panel</td></tr>
<tr><td>Installation</td><td>Browser</td><td>Browser</td></tr>
</tbody>
</table>

<h2>Was sich ändert</h2>
<p>Travian ist ein Wirtschaftsspiel mit Krieg obendrauf. Du planst Felder, Lager und Truppenproduktion Tage im Voraus, und ein erfolgreicher Angriff ist das Ende einer langen Vorbereitungskette. Swarm MMO hat keine Wirtschaft zu planen. Jeder Planet produziert Sonden mit einer Rate, die seine Stufe festlegt, eine Stufe kostet ${b.upgradeCostPerLevel} &times; Stufe&sup2; Sonden, und entschieden wird, wohin du schickst, was du hast.</p>
<p>Das Tempo folgt daraus. Ein Schwarm überquert eine Galaxie in Sekunden, eine Grenze kann sich also verschieben, während du zusiehst. Tage dauert das Endgame: Technologie, gekauft mit Energie aus Sonnen, ${b.techRunTotal} Energie für einen vollständigen Durchlauf bis Stufe ${b.maxTechLevel}, und ein Galaxie-Kollaps, der jede Sonne darin braucht.</p>
<p>Beide Spiele beenden eine Welt absichtlich. In Travian endet eine Runde, wenn ein Weltwunder fertig ist, und der nächste Server startet bei null. In Swarm MMO endet eine Galaxie, wenn ihr Schwarzes Loch kollabiert, der Rest des Universums läuft weiter, und Prestige, Technologie und Credits bleiben auf deinem Konto.</p>

<h2>Was Swarm MMO nicht hat</h2>
<ul>
<li><b>Keine Rohstoffwirtschaft.</b> Keine Felder, Lager, Händler oder Getreideverbrauch.</li>
<li><b>Kein Einheitenkatalog.</b> Keine Völker, Späher oder Belagerung. Ein Kampf entscheidet sich daran, wie viele Sonden ankommen.</li>
<li><b>Keinen Helden, keine Oasen, keine Artefakte.</b></li>
<li><b>Diplomatie nur über Pakte.</b> Clanmitglieder sind Verbündete, zwei Clans können einen Nichtangriffspakt schliessen, alle anderen lassen sich angreifen.</li>
</ul>
<p>Wenn dich an Travian die Wirtschaft gehalten hat, deckt der <a href="/de/weltraum-strategiespiele/wie-ogame">OGame-Vergleich</a> das Weltraumspiel ab, das sie behält. Swarm MMO passt zu dem Teil der Gewohnheit, der um Gebiet und Allianz geht.</p>

<h2>Weitere Spiele wie Travian</h2>
<ul>
<li><b>Travian: Kingdoms.</b> Travians zweite Version, mit Königreichen und Statthaltern auf den bekannten Dörfern.</li>
<li><b>Tribal Wars.</b> Ein Browserspiel mit Dörfern, Rohstoffen, Truppen und Stämmen, in fast allem nah an Travian.</li>
<li><b>Ikariam.</b> Ein Browserspiel auf Inseln, mit Rohstoffen, Bauschleifen und Allianzen, in langsamerem und wirtschaftlicherem Tempo.</li>
<li><b>OGame.</b> Derselbe Aufbau im Weltraum: mehrere Rohstoffe, Bauschleifen und Flotten, die Stunden brauchen.</li>
<li><b>Swarm MMO.</b> Eine dauerhafte, geteilte Galaxie im Browser mit einem Rohstoff, einer Einheit und Angriffen, die in Sekunden landen.</li>
</ul>

<h2>Was mitkommt</h2>
<p>Die Karte lesen. Planeten, die neben deinen die Farbe wechseln, sind dasselbe Signal wie Dörfer eines Nachbarn, die in deine Richtung wachsen, und die Antwort ist dieselbe: verstärke die, die du halten willst, und werte sie auf. Clans funktionieren wie eine Allianz, und eine Galaxie ist erst gewonnen, wenn der Clan jede Sonne darin hält.</p>
<p><a href="${PLAY}">Spielen</a> kostet nichts und braucht kein Konto.</p>`,
      questionsHeading: "Fragen",
      faq: [
        {
          question: "Welche Spiele sind wie Travian?",
          answer:
            "Tribal Wars und Ikariam behalten Travians Dörfer oder Inseln, Rohstoffe und Bauschleifen im Browser, und Travian: Kingdoms ist seine zweite Version. OGame verlegt denselben Aufbau in den Weltraum. Swarm MMO behält die geteilte Welt und die Allianz, mit sehr viel weniger Wirtschaft.",
        },
        {
          question: "Ist Swarm MMO wie Travian?",
          answer:
            "Im Aufbau: eine dauerhafte Browserwelt, die alle teilen, gespielt in kurzen Besuchen, mit Allianzen. Im Detail ist es einfacher: ein Rohstoff, eine Einheit, keine Bauschleife, und Angriffe, die in Sekunden landen.",
        },
        {
          question: "Läuft Swarm MMO in Runden wie ein Travian-Server?",
          answer: `Keine festen Runden. Eine Galaxie endet, wenn ein Spieler ihr Schwarzes Loch kollabieren lässt, oder wenn ein Schwarzes Loch ohne Garnison ab Tag ${b.instabilityDays} instabil wird. Andere Galaxien bleiben unberührt, und dein Konto behält Prestige, Technologie, Credits und Skins.`,
        },
        {
          question: "Kann Geld in Swarm MMO Dinge beschleunigen?",
          answer:
            "Nein. Credits kaufen Skins, Emotes, Farben und das Panel der Kommandozentrale. Sie kaufen nie Sonden, Produktion, Bauzeit oder Kampfkraft.",
        },
        {
          question: "Gibt es ein Weltraumspiel, das näher an Travian ist?",
          answer:
            'OGame behält das meiste von Travians Aufbau: mehrere Rohstoffe, Bauschleifen und Flotten, die Stunden brauchen. Der <a href="/de/weltraum-strategiespiele/wie-ogame">OGame-Vergleich</a> deckt ab, was Swarm MMO mit ihm teilt.',
        },
      ],
      wikiLinks: ["clans", "planets", "attacking", "black-holes"],
    },
    {
      page: "like-galcon",
      slug: "wie-galcon",
      nav: "Spiele wie Galcon",
      title: "Spiele wie Galcon: 5 Eroberungsspiele" + SUFFIX,
      description:
        "Fünf Spiele wie Galcon: Auralux, Eufloria, Mushroom Wars 2, State.io und Swarm MMO, das dieselbe Ziehgeste auf einer für alle geteilten Galaxie spielt.",
      heading: "Spiele wie Galcon",
      lead: "Am nächsten an Galcon sind Auralux und Eufloria. Swarm MMO nutzt dieselbe Geste auf einer Galaxie, die du mit allen teilst, statt in einer privaten Partie.",
      body: `
<p>Galcon ist das Spiel, das die Geste festgelegt hat: von einem eigenen Planeten auf einen fremden ziehen, und ein Teil dessen, was dort steht, fliegt hinüber und kämpft. Swarm MMO benutzt dieselbe Geste. Alles darum herum ist anders: Bei Galcon ist die Geste eine Partie, hier nur eine Mechanik.</p>

<h2>Nebeneinander</h2>
<table>
<thead><tr><th></th><th>Galcon</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Grundbefehl</td><td>Von Planet zu Planet ziehen</td><td>Von Planet zu Planet ziehen</td></tr>
<tr><td>Dauer</td><td>Eine Partie, Minuten lang</td><td>Keine Runden, aber eine Galaxie endet trotzdem</td></tr>
<tr><td>Gegner</td><td>Eine Handvoll, oder KI</td><td>Alle in der Galaxie gleichzeitig</td></tr>
<tr><td>Karte</td><td>Pro Partie erzeugt</td><td>Eine geteilte Spiralgalaxie, und weitere, wenn sie sich füllen</td></tr>
<tr><td>Kapazität</td><td>Planeten laufen voll</td><td>Keine Grenze, und nichts verfällt</td></tr>
<tr><td>Fortschritt</td><td>Keiner zwischen Partien</td><td>Energie, Technologie, Prestige auf dem Konto</td></tr>
<tr><td>Offline</td><td>Partie endet</td><td>Produktion und Automatisierung laufen weiter</td></tr>
<tr><td>Sieg</td><td>Die Karte halten</td><td>Das Schwarze Loch einer Galaxie kollabieren lassen</td></tr>
</tbody>
</table>

<h2>Was die Dauerhaftigkeit ändert</h2>
<p>In einer Partie gibt es kein Sparen. Alles, was du hast, ist am Ende der Partie entweder eingesetzt oder verschwendet. Swarm MMO hat keine Kapazitätsgrenze, und nichts verfällt: ein Planet kann beliebig lange auf einem Vorrat sitzen, und Warten ist eine echte Strategie. Ein Planet auf Stufe ${b.maxPlanetLevel} legt jede Minute ${b.maxPlanetLevel} Sonden auf diesen Haufen, ob du da bist oder nicht.</p>
<p>Es ändert auch, was ein Fehler kostet. Eine verlorene Partie ist in Minuten vorbei; eine verlorene Grenze ist etwas, neben dem du wohnst. Das gilt in beide Richtungen, denn ein Nachbar, der sich überdehnt, ist eine Grenze, die du den Rest der Woche verschieben kannst.</p>
<p>Sonnen und Schwarze Löcher haben kein Galcon-Gegenstück. Eine Sonne liefert Energie, Energie kauft Technologie, und Sonden auf eine Sonne werden bei der Ankunft im Verhältnis ${b.superProbeCost} zu 1 zu Supersonden. Supersonden werden an einem Schwarzen Loch erneut ${b.megaProbeCost} zu 1 zu Megasonden, und ${b.collapseThreshold} Megasonden auf einem Schwarzen Loch in deinem Besitz erlauben den Kollaps der Galaxie.</p>

<h2>Was Swarm MMO nicht hat</h2>
<ul>
<li><b>Keine Partien.</b> Es gibt nichts zu suchen und keine Lobby. Du startest in die laufende Karte.</li>
<li><b>Keine KI-Gegner.</b> Neutrale Planeten haben Garnisonen, aber absichtlich gegen dich spielt nur, wer ein Mensch ist.</li>
<li><b>Keine Einzelspieler-Kampagne und keinen Rätselmodus.</b></li>
<li><b>Keine feste Spieldauer.</b> Wer ein Spiel will, das innerhalb einer Tramfahrt fertig ist, sucht die falsche Form.</li>
</ul>
<p>Galcon selbst ist immer noch die sauberste Version der kurzen, abgeschlossenen Form.</p>

<h2>Weitere Spiele wie Galcon</h2>
<ul>
<li><b>Auralux.</b> Sonnen produzieren Einheiten, die sich bei Kontakt eins zu eins aufheben. Kurze Levels, meist gegen KI, auf Handy und PC.</li>
<li><b>Eufloria.</b> Ein ruhiges Einzelspieler-Spiel über Setzlinge, die zwischen Asteroiden geschickt werden, auf PC, Konsole und Handy.</li>
<li><b>Mushroom Wars 2.</b> Einheiten, die zwischen Gebäuden geschickt werden, mit Online-Partien gegen andere Spieler, auf Handy und PC.</li>
<li><b>State.io.</b> Derselbe Wisch zwischen Territorien auf dem Handy, in kurzen Levels gegen Bots.</li>
<li><b>Swarm MMO.</b> Die Galcon-Ziehgeste im Browser, auf einer dauerhaften Galaxie, die alle Spieler teilen.</li>
</ul>

<h2>Einstieg mit Galcon-Gewohnheiten</h2>
<p>Das Muskelgedächtnis überträgt direkt, zwei Gewohnheiten brauchen eine Anpassung. Expandiere härter, als eine Partie es belohnen würde, denn jeder Planet verzinst sich, solange du ihn hältst. Und werte auf, was es in Galcon nicht gibt: ${b.upgradeCostPerLevel} &times; Stufe&sup2; Sonden kaufen eine Stufe, also ${b.upgradeToLevel2} für Stufe 2 und ${b.upgradeToLevel3} für Stufe 3, und eine höhere Stufe ist eine dauerhaft höhere Rate statt eines einmaligen Gewinns.</p>
<p><a href="${PLAY}">Spielen</a> im Browser, als Gast, ohne Installation.</p>`,
      questionsHeading: "Fragen",
      faq: [
        {
          question: "Welche Spiele sind wie Galcon?",
          answer:
            "Auralux und Eufloria behalten die kurze, abgeschlossene Form. Mushroom Wars 2 bringt Online-Partien dazu, und State.io legt den Wisch aufs Handy. Swarm MMO nutzt dieselbe Ziehgeste auf einer dauerhaften Galaxie, die alle Spieler teilen.",
        },
        {
          question: "Ist Swarm MMO dasselbe wie Galcon?",
          answer:
            "Der Grundbefehl ist derselbe: von deinem Planeten auf ein Ziel ziehen, und ein Teil deiner Sonden fliegt hinüber. Der Unterschied ist, dass die Karte dauerhaft und geteilt ist statt eine Partie, Produktion, Upgrades und Gebiet also zwischen den Sitzungen bestehen bleiben.",
        },
        {
          question: "Gibt es in Swarm MMO kurze Partien?",
          answer:
            "Nein. Es gibt keine Runden und keine Lobby. Eine Galaxie endet irgendwann, kollabiert von einem Spieler oder instabil geworden, aber sofort entsteht eine neue, und ein Besuch selbst kann so kurz sein, wie du willst.",
        },
        {
          question: "Laufen Planeten voll wie in Galcon?",
          answer:
            "Nein. Es gibt keine Kapazitätsgrenze, und nichts verfällt, ein Planet kann also auf einem beliebig grossen Vorrat sitzen. Damit ist Sparen eine echte Option statt Verschwendung.",
        },
        {
          question: "Kann ich Swarm MMO gegen KI spielen?",
          answer:
            "Nein. Neutrale Planeten halten eine Garnison und müssen eingenommen werden, aber jeder Gegner, der von sich aus gegen dich handelt, ist ein anderer Spieler.",
        },
      ],
      wikiLinks: ["getting-started", "attacking", "planets", "suns"],
    },
    {
      page: "like-eufloria",
      slug: "wie-eufloria",
      nav: "Spiele wie Eufloria",
      title: "Spiele wie Eufloria: 4 Schwarm-Strategiespiele" + SUFFIX,
      description:
        "Vier Spiele wie Eufloria: Galcon, Auralux, Mushroom Wars 2 und Swarm MMO, das Schwärme zwischen Planeten auf einer mit anderen Spielern geteilten Karte schickt.",
      heading: "Spiele wie Eufloria",
      lead: "Am nächsten an Eufloria sind Galcon und Auralux. Swarm MMO schickt Schwärme zwischen Körpern im All, gegen Menschen statt gegen eine Kampagne.",
      body: `
<p>Eufloria ist ein ruhiges Einzelspieler-Strategiespiel über Setzlinge. Bäume auf Asteroiden lassen Setzlinge wachsen, du schickst die Setzlinge auf andere Asteroiden, und kommen genug an, nehmen sie den Asteroiden ein und pflanzen eigene Bäume. Swarm MMO läuft nach derselben Schleife, mit Sonden und Planeten, und stellt sie auf eine Galaxie, um die andere Spieler kämpfen.</p>

<h2>Nebeneinander</h2>
<table>
<thead><tr><th></th><th>Eufloria</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Einheit</td><td>Setzlinge, von Bäumen gezüchtet</td><td>Sonden, von Planeten produziert</td></tr>
<tr><td>Befehl</td><td>Setzlinge zwischen Asteroiden schicken</td><td>Sonden zwischen Planeten ziehen</td></tr>
<tr><td>Einheitenwerte</td><td>Vom Asteroiden festgelegt, auf dem sie wuchsen</td><td>Eine Einheit; Technologie ändert die Zahlen</td></tr>
<tr><td>Karte</td><td>Ein Level in einer Kampagne</td><td>Eine dauerhafte, geteilte Galaxie</td></tr>
<tr><td>Gegner</td><td>KI-Reiche</td><td>Andere Spieler</td></tr>
<tr><td>Fortschritt</td><td>Level werden freigeschaltet</td><td>Energie, Technologie und Prestige auf dem Konto</td></tr>
<tr><td>Offline</td><td>Spiel pausiert</td><td>Produktion und Automatisierung laufen weiter</td></tr>
<tr><td>Plattformen</td><td>PC, PlayStation, mobil</td><td>Jeder Browser, Rechner oder Handy</td></tr>
</tbody>
</table>

<h2>Was die geteilte Karte ändert</h2>
<p>Eufloria kann geduldig sein, weil dich nichts hetzt. Swarm MMO behält etwas von dieser Geduld: ein Planet kann beliebig lange auf einem Vorrat sitzen, und nichts verfällt. Aber auf der anderen Seite der Grenze steht ein Mensch, der genauso spart. Ein Planet auf Stufe ${b.maxPlanetLevel} legt jede Minute ${b.maxPlanetLevel} Sonden dazu, ob du online bist oder nicht, und bei ihm gilt dasselbe.</p>
<p>Euflorias Bäume haben eine Entsprechung in Upgrades. Eine Stufe kostet ${b.upgradeCostPerLevel} &times; Stufe&sup2; Sonden, also ${b.upgradeToLevel2} für Stufe 2 und ${b.upgradeToLevel3} für Stufe 3, und jede Stufe ist eine dauerhaft höhere Rate. Sonnen nehmen den Platz der selteneren Asteroiden ein: sie wandeln Sonden im Verhältnis ${b.superProbeCost} zu 1 in Supersonden um und liefern Energie, die Technologie kauft.</p>

<h2>Was Swarm MMO nicht hat</h2>
<ul>
<li><b>Keine Kampagne, keine Geschichte.</b> Du startest in eine laufende Galaxie.</li>
<li><b>Keine KI-Gegner.</b> Neutrale Planeten haben Garnisonen, aber nichts greift dich an ausser anderen Spielern.</li>
<li><b>Keine Baumarten.</b> Planeten unterscheiden sich nach Stufe, nicht danach, was auf ihnen wächst.</li>
<li><b>Keine Pause.</b> Die Galaxie läuft weiter, wenn du den Tab schliesst.</li>
</ul>
<p>Wenn dir die Ruhe des Alleinspielens wichtig ist, ist Eufloria dafür weiterhin das bessere Spiel. Der <a href="/de/weltraum-strategiespiele/wie-galcon">Galcon-Vergleich</a> deckt einen schnelleren Verwandten aus derselben Familie ab.</p>

<h2>Weitere Spiele wie Eufloria</h2>
<ul>
<li><b>Galcon.</b> Schiffe, die zwischen Planeten geschickt werden, in kurzen Partien gegen KI oder Online-Spieler, auf PC und Handy.</li>
<li><b>Auralux.</b> Sonnen produzieren Einheiten, die sich bei Kontakt aufheben, in kurzen Levels mit einem ruhigen Look nahe an Eufloria.</li>
<li><b>Mushroom Wars 2.</b> Einheiten, die zwischen Gebäuden geschickt werden, mit Kampagne und Online-Partien, auf Handy und PC.</li>
<li><b>Swarm MMO.</b> Sonden, die im Browser zwischen Planeten geschickt werden, auf einer dauerhaften Galaxie, die mit anderen Spielern geteilt wird.</li>
</ul>

<h2>Einstieg mit Eufloria-Gewohnheiten</h2>
<p>Expandiere früher, als du es gegen die KI tätest. Jeder Planet, den du nimmst, produziert, solange du ihn hältst, und die neutralen Planeten in der Nähe deines Starts gehören dem, der zuerst da ist. Halte eine Reserve auf den Planeten an deiner Grenze, denn der Angriff, den du bekommst, ist der, den ein Spieler gewählt hat, nachdem er deine Garnison gesehen hat.</p>
<p><a href="${PLAY}">Spielen</a> im Browser, ohne Installation, ohne Konto.</p>`,
      questionsHeading: "Fragen",
      faq: [
        {
          question: "Welche Spiele sind wie Eufloria?",
          answer:
            "Galcon und Auralux nutzen dieselbe Schleife aus Einheiten, die in kurzen Partien zwischen Körpern geschickt werden. Mushroom Wars 2 bringt eine Kampagne und Online-Partien dazu. Swarm MMO spielt die Schleife auf einer dauerhaften Galaxie gegen andere Spieler.",
        },
        {
          question: "Ist Swarm MMO wie Eufloria?",
          answer:
            "Die Kernschleife ist dieselbe: Körper produzieren Einheiten, und du schickst Einheiten, um weitere Körper einzunehmen. Swarm MMO hat eine Einheitenart, und die Karte ist eine dauerhafte, mit anderen Spielern geteilte Galaxie statt ein Kampagnen-Level.",
        },
        {
          question: "Ist Swarm MMO Einzelspieler?",
          answer:
            "Nein. Jeder Gegner ist ein anderer Spieler, und es gibt keinen Offline- oder KI-Modus.",
        },
        {
          question: "Ist es so entspannt wie Eufloria?",
          answer:
            "Stellenweise ist es langsam, denn das Endgame rechnet in Tagen, und Automatisierung kann ein Reich zwischen Besuchen am Laufen halten. Ruhig auf dieselbe Art ist es nicht, denn ein Nachbar kann Planeten nehmen, während du weg bist.",
        },
        {
          question: "Was ersetzt Euflorias Bäume?",
          answer: `Planetenstufen. Einen Planeten aufzuwerten erhöht, was er jede Minute produziert, bis Stufe ${b.maxPlanetLevel}.`,
        },
      ],
      wikiLinks: ["getting-started", "planets", "automation", "suns"],
    },
    {
      page: "like-auralux",
      slug: "wie-auralux",
      nav: "Spiele wie Auralux",
      title: "Spiele wie Auralux: 5 Eroberungsspiele" + SUFFIX,
      description:
        "Fünf Spiele wie Auralux: Galcon, Eufloria, Mushroom Wars 2, State.io und Swarm MMO, wo sich Einheiten genauso aufheben, auf einer für alle geteilten Karte.",
      heading: "Spiele wie Auralux",
      lead: "Am nächsten an Auralux sind Galcon und Eufloria. Swarm MMO nutzt dieselbe Rechnung Einheiten gegen Einheiten, auf einer Karte, die nie zurückgesetzt wird.",
      body: `
<p>Auralux dampft Echtzeitstrategie auf sehr wenig ein: Sonnen produzieren Einheiten, Einheiten warten um ihre Sonne, bis du sie irgendwohin schickst, und treffen zwei Farben aufeinander, heben sie sich eins zu eins auf. Swarm MMO spielt nach fast derselben Rechnung. Was es ändert, sind Grösse und Lebensdauer der Karte.</p>

<h2>Nebeneinander</h2>
<table>
<thead><tr><th></th><th>Auralux</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Produzenten</td><td>Sonnen, aufgewertet durch Einheiten, die man ihnen zuführt</td><td>Planeten, aufgewertet mit Sonden bis Stufe ${b.maxPlanetLevel}</td></tr>
<tr><td>Kampf</td><td>Einheiten heben sich eins zu eins auf</td><td>Sonden heben sich auf, angepasst durch Technologie</td></tr>
<tr><td>Karte</td><td>Feste Levels</td><td>Eine dauerhafte, geteilte Galaxie</td></tr>
<tr><td>Gegner</td><td>KI auf den meisten Karten</td><td>Andere Spieler</td></tr>
<tr><td>Dauer</td><td>Minuten pro Level</td><td>Keine Runden, aber eine Galaxie endet trotzdem</td></tr>
<tr><td>Fortschritt</td><td>Level werden freigeschaltet</td><td>Energie, Technologie und Prestige auf dem Konto</td></tr>
<tr><td>Offline</td><td>Spiel pausiert</td><td>Produktion und Automatisierung laufen weiter</td></tr>
</tbody>
</table>

<h2>Was die Dauerhaftigkeit ändert</h2>
<p>Ein Auralux-Level belohnt Tempo: früh einsteigen, die neutralen Sonnen nehmen, und das Level ist in wenigen Minuten entschieden. In Swarm MMO gehören die Neutralen weiterhin dem, der zuerst da ist, aber nichts endet, wenn sie weg sind. Planeten haben keine Kapazitätsgrenze, und nichts verfällt, ein Vorrat ist also ein echter Wert, und ein Planet auf der höchsten Stufe produziert weiter ${b.maxPlanetLevel} Sonden pro Minute, solange du ihn hältst.</p>
<p>Ein Unentschieden geht an den Verteidiger, einen Planeten einzunehmen braucht also seine Garnison plus eins, gezählt bei der Ankunft und nicht beim Start. Ziehst du von einem einzelnen Planeten, rechnet dir das Senderad diese Zahl aus.</p>
<p>Sonnen funktionieren hier anders. Nichts umkreist sie und wartet auf Befehle: Sonden, die auf eine Sonne geschickt werden, wandeln sich im Verhältnis ${b.superProbeCost} zu 1 in Supersonden um, und eine Sonne in deinem Besitz liefert Energie, die Technologie kauft.</p>

<h2>Was Swarm MMO nicht hat</h2>
<ul>
<li><b>Keine Levels oder Rätsel.</b> Es gibt eine laufende Karte und kein gestaltetes Szenario.</li>
<li><b>Keine KI-Gegner.</b> Jeder Gegner ist ein Mensch.</li>
<li><b>Keine kurze Partie.</b> Ein Besuch kann kurz sein, aber das Spiel selbst läuft tagelang.</li>
</ul>
<p>Auralux und <a href="/de/weltraum-strategiespiele/wie-galcon">Galcon</a> sind die bessere Wahl für ein abgeschlossenes Spiel, das innerhalb einer Busfahrt fertig ist.</p>

<h2>Weitere Spiele wie Auralux</h2>
<ul>
<li><b>Galcon.</b> Schiffe, die zwischen Planeten geschickt werden, in kurzen Partien gegen KI oder Online-Spieler, auf PC und Handy.</li>
<li><b>Eufloria.</b> Setzlinge, die zwischen Asteroiden geschickt werden, in einer ruhigen Einzelspieler-Kampagne.</li>
<li><b>Mushroom Wars 2.</b> Einheiten, die zwischen Gebäuden geschickt werden, mit Online-Partien gegen andere Spieler.</li>
<li><b>State.io.</b> Dieselbe Idee als Handyspiel: Truppen zwischen Territorien wischen, in kurzen Levels gegen Bots.</li>
<li><b>Swarm MMO.</b> Sonden, die sich bei Kontakt aufheben, im Browser, auf einer dauerhaften Galaxie, die alle Spieler teilen.</li>
</ul>

<h2>Einstieg mit Auralux-Gewohnheiten</h2>
<p>Nimm die Neutralen schnell, wie in einem Level, und hör dann auf, alles auszugeben. Das lange Spiel steckt im Aufwerten: ${b.upgradeCostPerLevel} &times; Stufe&sup2; Sonden kaufen eine Stufe, also ${b.upgradeToLevel2} für Stufe 2 und ${b.upgradeToLevel3} für Stufe 3, und aufgewertet werden die Planeten, die du halten willst.</p>
<p><a href="${PLAY}">Spielen</a> im Browser als Gast.</p>`,
      questionsHeading: "Fragen",
      faq: [
        {
          question: "Welche Spiele sind wie Auralux?",
          answer:
            "Galcon und Eufloria sind am nächsten, mit Einheiten, die in kurzen Partien zwischen Körpern geschickt werden. Mushroom Wars 2 bringt Online-Partien dazu, und State.io ist die Handyversion der Idee. Swarm MMO spielt sie auf einer dauerhaften Galaxie, die alle Spieler teilen.",
        },
        {
          question: "Ist Swarm MMO wie Auralux?",
          answer:
            "Die Kampfrechnung ist ähnlich: Einheiten unterschiedlicher Seiten heben sich auf, und wer mehr übrig hat, hält das Ziel. Die Karte ist eine dauerhafte, mit anderen Spielern geteilte Galaxie statt ein festes Level gegen KI.",
        },
        {
          question: "Kann ich Swarm MMO offline spielen?",
          answer:
            "Nein. Jeder Planet steht auf einer geteilten Server-Karte, es braucht also eine Verbindung. Deine Planeten produzieren aber weiter, während du getrennt bist.",
        },
        {
          question: "Ist Swarm MMO Echtzeit-Multiplayer?",
          answer:
            "Ja. Alle Spieler einer Galaxie handeln zur selben Zeit, und ein Verteidiger kann einen Planeten verstärken, während der Schwarm, der auf ihn zufliegt, noch unterwegs ist.",
        },
        {
          question: "Wie lange dauert eine Partie Swarm MMO?",
          answer: `Es gibt keine Partien. Eine Galaxie hält, bis jemand ihr Schwarzes Loch kollabieren lässt oder es ab Tag ${b.instabilityDays} instabil wird, und dein Konto läuft in der nächsten weiter.`,
        },
      ],
      wikiLinks: ["attacking", "planets", "suns", "energy-and-tech"],
    },
    {
      page: "like-state-io",
      slug: "wie-state-io",
      nav: "Spiele wie State.io",
      title: "Spiele wie State.io mit echten Spielern" + SUFFIX,
      description:
        "Vier Spiele wie State.io: Galcon, Mushroom Wars 2, Auralux und Swarm MMO, das dieselbe Ziehgeste im Browser gegen echte Spieler statt gegen Bots spielt.",
      heading: "Spiele wie State.io",
      lead: "Am nächsten an State.io mit Online-Gegnern sind Galcon und Mushroom Wars 2. Swarm MMO nutzt dieselbe Ziehgeste gegen echte Spieler auf einer Karte, die sich erinnert.",
      body: `
<p>State.io und die mobilen Eroberungsspiele, die ihm ähneln, bauen auf einer Geste: von einem eigenen Territorium auf ein gewünschtes wischen, und Truppen marschieren hinüber und kämpfen. Jedes Level ist eine Karte gegen Computergegner und dauert eine bis zwei Minuten. Swarm MMO nutzt dieselbe Geste auf Planeten, gegen andere Menschen, auf einer Karte, die nicht zurückgesetzt wird.</p>

<h2>Nebeneinander</h2>
<table>
<thead><tr><th></th><th>State.io</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Grundbefehl</td><td>Von Territorium zu Territorium wischen</td><td>Von Planet zu Planet ziehen</td></tr>
<tr><td>Gegner</td><td>Bots</td><td>Andere Spieler</td></tr>
<tr><td>Dauer</td><td>Levels, je eine bis zwei Minuten</td><td>Keine Runden, aber eine Galaxie endet trotzdem</td></tr>
<tr><td>Karte</td><td>Für jedes Level neu erzeugt</td><td>Eine dauerhafte, geteilte Galaxie</td></tr>
<tr><td>Upgrades</td><td>Zwischen Levels gekauft</td><td>Planetenstufen auf der Karte, Technologie auf dem Konto</td></tr>
<tr><td>Offline</td><td>Nichts passiert</td><td>Produktion und Automatisierung laufen weiter</td></tr>
<tr><td>Plattform</td><td>Handy-App</td><td>Jeder Browser, Handy oder Rechner</td></tr>
</tbody>
</table>

<h2>Was echte Gegner ändern</h2>
<p>Ein Bot greift nach einem Muster an. Ein Spieler greift den Planeten an, den du dünn verlassen hast, während du woanders hinschaust, und merkt sich, wer ihm das angetan hat. Der grösste Teil des Könnens in Swarm MMO besteht darin, zu lesen, was die Farben in deiner Nähe tun, und eine Garnison dort zu halten, wo sie geprüft wird.</p>
<p>Die Karte behält auch, was du tust. Ein Planet, den du nimmst, bleibt deiner, bis ihn dir jemand wieder wegnimmt, produziert jede Minute Sonden nach seiner Stufe, und lässt sich für ${b.upgradeCostPerLevel} &times; Stufe&sup2; Sonden aufwerten, bis Stufe ${b.maxPlanetLevel}. Es gibt nichts zu wiederholen: die nächste Sitzung startet genau dort, wo die letzte die Karte verlassen hat.</p>

<h2>Was Swarm MMO nicht hat</h2>
<ul>
<li><b>Keine Levels oder Sterne.</b> Es gibt eine laufende Karte.</li>
<li><b>Keine Bots zum Üben.</b> Neutrale Planeten halten eine Garnison, und jeder Gegner ist ein Mensch.</li>
<li><b>Keinen Offline-Modus.</b> Die Karte liegt auf einem Server, es braucht also eine Verbindung.</li>
<li><b>Kein Zwei-Minuten-Spiel.</b> Ein Besuch kann so kurz sein, aber das Spiel selbst geht tagelang weiter.</li>
</ul>

<h2>Weitere Spiele wie State.io</h2>
<ul>
<li><b>Galcon.</b> Die ursprüngliche Ziehgeste zwischen Planeten, in kurzen Partien gegen KI oder Online-Spieler, auf PC und Handy.</li>
<li><b>Mushroom Wars 2.</b> Einheiten, die zwischen Gebäuden geschickt werden, mit Kampagne und Online-Partien gegen andere Spieler, auf Handy und PC.</li>
<li><b>Auralux.</b> Sonnen produzieren Einheiten, die sich bei Kontakt aufheben, in kurzen Levels, meist gegen KI.</li>
<li><b>Swarm MMO.</b> Dieselbe Ziehgeste im Handy- oder Desktop-Browser, gegen andere Spieler auf einer dauerhaften Galaxie.</li>
</ul>

<h2>Einstieg mit State.io-Gewohnheiten</h2>
<p>Der Wisch überträgt direkt. Zwei Dinge unterscheiden sich. Du musst nicht die ganze Karte einnehmen, um voranzukommen, denn jeder Planet zahlt sich aus, solange du ihn hältst. Und ein Planet, der nach einem Angriff leer bleibt, ist eine Einladung an den Spieler neben dir, schick also einen Teil einer Garnison statt alles.</p>
<p><a href="${PLAY}">Spielen</a> im Browser auf demselben Handy, als Gast.</p>`,
      questionsHeading: "Fragen",
      faq: [
        {
          question: "Welche Spiele sind wie State.io?",
          answer:
            "Galcon ist die ursprüngliche Ziehgeste zwischen Planeten, und Mushroom Wars 2 hat dieselbe Idee mit Online-Partien. Auralux behält die kurzen Levels. Swarm MMO nutzt die Ziehgeste gegen echte Spieler im Browser, auf einer Karte, die nicht zurückgesetzt wird.",
        },
        {
          question: "Ist Swarm MMO wie State.io?",
          answer:
            "Die Geste ist dieselbe: von etwas Eigenem auf etwas Gewünschtes ziehen, und deine Einheiten gehen los und kämpfen. Die Gegner sind echte Spieler, und die Karte ist eine dauerhafte Galaxie statt eine Reihe von Levels.",
        },
        {
          question: "Gibt es eine Swarm-MMO-App?",
          answer:
            "Aus einem App Store gibt es nichts zu holen. Es läuft in mobilen Browsern, und auf den Startbildschirm gelegt installiert es sich als Progressive Web App.",
        },
        {
          question: "Kann ich Swarm MMO gegen Bots spielen?",
          answer:
            "Nein. Neutrale Planeten haben Garnisonen, die geschlagen werden müssen, aber nur andere Spieler spielen gegen dich.",
        },
        {
          question: "Ist Swarm MMO Pay-to-win?",
          answer:
            "Nein. Credits kaufen Skins, Emotes, Farben und das Panel der Kommandozentrale, nie Sonden oder Kampfkraft, und Quests und Meteoriten zahlen sie gratis aus.",
        },
      ],
      wikiLinks: ["getting-started", "attacking", "controls", "planets"],
    },
    {
      page: "idle",
      slug: "idle",
      nav: "Idle-Weltraumspiel",
      title: "Idle-Weltraumspiele wie Swarm Simulator" + SUFFIX,
      description:
        "Swarm MMO produziert offline, automatisiert sich und setzt sich durch einen Galaxie-Kollaps zurück. Dazu vier Idle-Spiele, von Swarm Simulator bis Paperclips.",
      heading: "Idle- und Incremental-Weltraumspiele",
      lead: "Swarm MMO ist ein Idle-Spiel mit anderen Spielern darin. Swarm Simulator und Universal Paperclips sind die nächsten Einzelspieler-Spiele.",
      body: `
<p>Swarm MMO hat die drei Teile, aus denen ein Incremental-Spiel gebaut ist: eine Rate, die wächst, Automatisierung, die das Klicken abnimmt, und einen Reset, der sich bezahlt. Es hat ausserdem andere Spieler, die wegnehmen können, was die Rate produziert hat. Wenn dieser letzte Teil ein Ausschlussgrund ist, ist es nicht das richtige Spiel, und der Rest der Seite ändert daran nichts.</p>

<h2>Die Rate</h2>
<p>Jeder Planet in deinem Besitz produziert jede Minute Sonden, nach seiner Stufe: Stufe 1 macht 1, Stufe ${b.maxPlanetLevel} macht ${b.maxPlanetLevel}. Eine Stufe kostet ${b.upgradeCostPerLevel} &times; Stufe&sup2; Sonden, also ${b.upgradeToLevel2} für Stufe 2, ${b.upgradeToLevel3} für Stufe 3, ${b.upgradeToLevel4} für Stufe 4. Es gibt keine Kapazitätsgrenze und nichts verfällt, der Haufen wächst also nur, solange du ihn nicht ausgibst oder den Planeten verlierst.</p>
<p>Wachstum kommt aus zwei Quellen zugleich: mehr Planeten, und höhere Stufen auf denen, die du hast. Sonnen sind die dritte und liefern Energie, die Technologie bis Stufe ${b.maxTechLevel} kauft, zum Preis von ${b.techRunTotal} Energie für einen vollständigen Durchlauf.</p>

<h2>Die Automatisierung</h2>
<p>Nach den ersten Minuten ist Klicken optional. Ein Planet kann sich selbst aufwerten, sobald er es sich leisten kann, und seine Sonden ab einer Schwelle zwischen ${b.thresholdMin} und ${b.thresholdMax} losschicken, entweder zur nächsten befreundeten Sonne oder auf ein Ziel, das du auf der Karte wählst. Sonnen tun eine Ebene höher dasselbe und speisen Supersonden ins Schwarze Loch ihrer Galaxie.</p>
<p>Die Kommandozentrale setzt eine dieser Einstellungen in einer Aktion über ein ganzes Reich, in Scheiben von bis zu ${b.commandBatchSize} Planeten. Das ist der Unterschied zwischen fünfzig Planeten und fünfhundert. Sie kostet ${b.commandCentreCredits} Credits für ${b.commandCentreDays} Tage, oder ${b.commandCentreDayCredits} Credits für einen einzelnen Tag.</p>

<h2>Die Prestige-Ebene</h2>
<p>Der Kollaps ist der Reset. Halte jede Sonne einer Galaxie, nimm das Schwarze Loch in ihrem Kern ein, häufe ${b.collapseThreshold} Megasonden darauf an und lass es kollabieren. Die Galaxie wird zerstört, deine Planeten darin eingeschlossen, und jede Sonne in deinem Besitz produziert danach dauerhaft mehr Energie. Prestige, Energie, Technologiestufen, Credits und Skins liegen auf dem Konto und überstehen jeden Kollaps.</p>
<p>Die Umwandlungskette macht aus einem Kollaps ein Projekt und keinen Kauf: Sonden werden an einer Sonne ${b.superProbeCost} zu 1 zu Supersonden, Supersonden an einem Schwarzen Loch ${b.megaProbeCost} zu 1 zu Megasonden, und alles unter einer ganzen Einheit kommt als nichts an. Eine Galaxiengrenze kostet einen Anteil des Schwarms, der mit dem Alter der Zielgalaxie sinkt, und hebt beide Schwellen mit ihm: alles in den ersten ${b.gracePeriodDays} Tagen einer Startgalaxie, so lange haben die Spieler, die darin gestartet sind, bevor jemand von aussen sie erreichen kann, danach ${b.borderTollDecayPctPerDay} Prozent weniger pro Tag, bis die Grenze ab Tag ${b.borderTollOpenDays} frei ist. Mindestens eine Galaxie hat immer gar keine Grenze, sodass sich immer irgendwo mit voller Stärke angreifen lässt.</p>

<h2>Wo es aufhört, ein Idle-Spiel zu sein</h2>
<ul>
<li><b>Deine Rate ist umkämpft.</b> Planeten können verloren gehen, während du offline bist. Automatisierung verteidigt und expandiert, garantiert aber nichts.</li>
<li><b>Der Reset braucht eine ganze Galaxie.</b> Ein Kollaps hängt daran, jede Sonne darin zu halten; Prestige ist eine Eroberung und keine Schwelle, die man durch Warten erreicht.</li>
<li><b>Die Zahlen bleiben klein.</b> Produktion ist linear in der Stufe, es gibt keine exponentielle Skalierung zum Zusehen. Wer einen Zähler auf 1e30 laufen sehen will, ist hier falsch.</li>
</ul>
<p>Mit dem Genre teilt es, dass Zeit ohne dich nicht verloren ist, und dass ein Reich, das gross genug ist, um mühsam zu werden, ein Reich ist, das du automatisieren kannst.</p>

<h2>Weitere Idle- und Incremental-Spiele</h2>
<ul>
<li><b>Swarm Simulator.</b> Ein kostenloses Browser-Idle-Spiel über einen wachsenden Insektenschwarm, Larve für Larve, mit Aufstiegen als Reset.</li>
<li><b>Universal Paperclips.</b> Ein kostenloses Browser-Incremental, das mit Büroklammern beginnt und mit Sonden endet, die sich durchs All ausbreiten.</li>
<li><b>Cookie Clicker.</b> Das bekannteste Incremental, im Browser und auf Steam, mit Himmelschips als Prestige-Ebene.</li>
<li><b>Antimatter Dimensions.</b> Reset um Reset, im Browser, auf Steam und auf dem Handy.</li>
</ul>
<p>Alle vier sind Einzelspieler-Spiele. <a href="${PLAY}">Spiele</a> Swarm MMO im Browser, ohne Installation, ohne Konto.</p>`,
      questionsHeading: "Fragen",
      faq: [
        {
          question: "Welche anderen Idle-Weltraumspiele gibt es?",
          answer:
            "Universal Paperclips endet mit Sonden, die sich durchs All ausbreiten, und Swarm Simulator lässt im Browser einen Schwarm wachsen. Cookie Clicker und Antimatter Dimensions sind die bekanntesten Incrementals. Alle sind Einzelspieler-Spiele; Swarm MMO ist das mit anderen Spielern.",
        },
        {
          question: "Ist Swarm MMO ein Idle-Spiel?",
          answer:
            "Teilweise. Produktion und Automatisierung laufen weiter, während du offline bist, und ein Reich lässt sich weitgehend ohne Hand führen. Es ist aber Spieler gegen Spieler, was du laufen lässt, kann dir also genommen werden, während du weg bist.",
        },
        {
          question: "Hat Swarm MMO Prestige?",
          answer: `Ja. Das Schwarze Loch einer Galaxie kollabieren zu lassen zerstört diese Galaxie samt deinem eigenen Besitz und erhöht dauerhaft die Energie, die jede Sonne in deinem Besitz produziert. Es braucht jede Sonne der Galaxie und ${b.collapseThreshold} Megasonden auf dem Schwarzen Loch.`,
        },
        {
          question: "Wie viel lässt sich automatisieren?",
          answer: `Planeten-Upgrades, und Sonden ab einer Schwelle zwischen ${b.thresholdMin} und ${b.thresholdMax} an die nächste befreundete Sonne oder ein gewähltes Ziel. Sonnen können ihr Schwarzes Loch genauso speisen. Etwas einzunehmen, das niemandem gehört, braucht ein von Hand gewähltes Ziel oder die <a href="/de/wiki/command-center">Kommandozentrale</a>, die ein ganzes Reich in einer Aktion auf seine nächsten neutralen Nachbarn richten kann. Eine gespeicherte Abfrage der Kommandozentrale kann auch nach Zeitplan laufen.`,
        },
        {
          question: "Verliere ich Fortschritt, wenn ich aufhöre zu spielen?",
          answer:
            "Planeten können verloren gehen, was auf dem Konto liegt nicht. Prestige, Energie, Technologiestufen, Credits und Skins bleiben, und die Produktion läuft weiter, während du weg bist.",
        },
      ],
      wikiLinks: ["automation", "command-center", "prestige", "planets"],
    },
    {
      page: "like-universal-paperclips",
      slug: "wie-universal-paperclips",
      nav: "Spiele wie Universal Paperclips",
      title: "Spiele wie Universal Paperclips: 5 Incrementals" + SUFFIX,
      description:
        "Fünf Spiele wie Universal Paperclips: Swarm Simulator, A Dark Room, Cookie Clicker, Antimatter Dimensions und Swarm MMO, ein Multiplayer-Sondenschwarmspiel.",
      heading: "Spiele wie Universal Paperclips",
      lead: "Am nächsten an Universal Paperclips sind A Dark Room und Swarm Simulator. Swarm MMO beginnt dort, wo dessen Sondenphase ansetzt, mit den Schwärmen anderer Spieler im Weg.",
      body: `
<p>Universal Paperclips beginnt mit einem Knopf, der eine Büroklammer macht, und endet mit selbstreplizierenden Sonden, die das Universum umwandeln. An den letzten Akt erinnern sich die meisten: ein Sondenzähler, der von selbst wächst, und ein Universum aus Materie, das sich langsam in mehr davon verwandelt. Swarm MMO beginnt etwa dort, wo dieser Akt ansetzt, mit Planeten, die Sonden produzieren, und Sonden, die weitere Planeten einnehmen, und fügt alle anderen hinzu, die dasselbe auf derselben Karte tun.</p>

<h2>Nebeneinander</h2>
<table>
<thead><tr><th></th><th>Universal Paperclips</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Spieler</td><td>Einzelspieler</td><td>Multiplayer, eine geteilte Galaxie</td></tr>
<tr><td>Wachstum</td><td>Exponentiell, bis zu riesigen Zahlen</td><td>Linear in der Planetenstufe, bis Stufe ${b.maxPlanetLevel}</td></tr>
<tr><td>Sonden</td><td>Selbstreplizierend, mit Vertrauen für ihre Werte ausgegeben</td><td>Von Planeten produziert; Technologie ändert ihre Zahlen</td></tr>
<tr><td>Widerstand</td><td>Drifter, spät im Spiel</td><td>Andere Spieler, von Anfang an</td></tr>
<tr><td>Automatisierung</td><td>Freigeschaltet durch Projekte</td><td>Planeten- und Sonnenautomatik, und die Kommandozentrale</td></tr>
<tr><td>Ende</td><td>Ein festes Ende nach einigen Stunden</td><td>Das Schwarze Loch einer Galaxie kollabieren lassen, dann weiterspielen</td></tr>
<tr><td>Preis</td><td>Kostenlos im Browser</td><td>Kostenlos im Browser</td></tr>
</tbody>
</table>

<h2>Der inkrementelle Teil</h2>
<p>Jeder Planet in deinem Besitz produziert jede Minute Sonden nach seiner Stufe. Eine Stufe kostet ${b.upgradeCostPerLevel} &times; Stufe&sup2; Sonden, also ${b.upgradeToLevel2} für Stufe 2, ${b.upgradeToLevel3} für Stufe 3 und ${b.upgradeToLevel4} für Stufe 4, und mehr Planeten und höhere Stufen verstärken sich gegenseitig. Sonnen bringen eine zweite Währung: sie liefern Energie, die Technologie bis Stufe ${b.maxTechLevel} kauft, ${b.techRunTotal} Energie für einen vollständigen Durchlauf.</p>
<p>Automatisierung nimmt das Klicken ab, ähnlich wie Paperclips' Projekte. Ein Planet kann sich selbst aufwerten, sobald er es sich leisten kann, und Sonden ab einer Schwelle zwischen ${b.thresholdMin} und ${b.thresholdMax} losschicken, und die <a href="/de/wiki/command-center">Kommandozentrale</a> wendet eine Einstellung auf ein ganzes Reich auf einmal an.</p>

<h2>Wo es nicht Paperclips ist</h2>
<ul>
<li><b>Die Zahlen bleiben klein.</b> Produktion ist linear in der Stufe, und kein Zähler braucht je wissenschaftliche Notation.</li>
<li><b>Die Materie wehrt sich.</b> Jeder Planet in deiner Nähe gehört jemandem oder wird von einer neutralen Garnison bewacht, und Spieler können zurückholen, was du genommen hast.</li>
<li><b>Es gibt keine Geschichte.</b> Keine Erzählstufen und keinen Schlusstext.</li>
<li><b>Kein Swarm Computing.</b> In Paperclips lässt sich der Drohnenschwarm in zusätzliche Rechenleistung umwandeln. Hier bewegt und kämpft der Schwarm nur.</li>
</ul>

<h2>Der Reset</h2>
<p>Eine Galaxie kollabieren zu lassen ist die Prestige-Ebene. Halte jede Sonne darin, nimm das Schwarze Loch ein, häufe ${b.collapseThreshold} Megasonden darauf an und lass es kollabieren. Die Galaxie wird zerstört, deine Planeten darin eingeschlossen, und jede Sonne in deinem Besitz produziert danach dauerhaft mehr Energie. Sonden werden an einer Sonne im Verhältnis ${b.superProbeCost} zu 1 zu Supersonden, und Supersonden werden an einem Schwarzen Loch im Verhältnis ${b.megaProbeCost} zu 1 zu Megasonden, jede Megasonde entspricht also ${b.probesPerMegaprobe} Sonden.</p>
<h2>Weitere Spiele wie Universal Paperclips</h2>
<ul>
<li><b>A Dark Room.</b> Ein kostenloses Browserspiel, das mit einem einzigen Knopf beginnt und sich immer weiter öffnet, mit einer Geschichte, die über die Oberfläche erzählt wird.</li>
<li><b>Swarm Simulator.</b> Ein kostenloses Browser-Idle-Spiel über einen wachsenden Insektenschwarm, mit Aufstiegen als Reset.</li>
<li><b>Cookie Clicker.</b> Das bekannteste Incremental, im Browser und auf Steam.</li>
<li><b>Antimatter Dimensions.</b> Ein Incremental aus Reset um Reset, im Browser, auf Steam und auf dem Handy.</li>
<li><b>Swarm MMO.</b> Sonden, die sich im Browser durch eine Galaxie ausbreiten, die mit anderen Spielern geteilt wird.</li>
</ul>

<p>Die <a href="/de/weltraum-strategiespiele/idle">Idle-Spiele-Seite</a> geht weiter auf Automatisierung und Prestige ein. <a href="${PLAY}">Spielen</a> im Browser, kein Konto nötig.</p>`,
      questionsHeading: "Fragen",
      faq: [
        {
          question: "Welche Spiele sind wie Universal Paperclips?",
          answer:
            "A Dark Room entfaltet sich auf dieselbe Weise aus einem einzigen Knopf, und Swarm Simulator lässt im Browser einen Schwarm wachsen. Cookie Clicker und Antimatter Dimensions sind die klassischen Incrementals. Swarm MMO ist das Multiplayer-Spiel, mit Sondenschwärmen, die um eine Galaxie konkurrieren.",
        },
        {
          question: "Ist Swarm MMO wie Universal Paperclips?",
          answer:
            "Es teilt das späte Spiel: Sonden, die sich durchs All ausbreiten, und ein Zähler, der ohne dich wächst. Es ist Multiplayer, die Zahlen bleiben klein, und es gibt keine Geschichte.",
        },
        {
          question: "Lässt sich Swarm MMO idle spielen?",
          answer:
            "Weitgehend. Planeten produzieren, während du offline bist, und Automatisierung kann sie aufwerten und von selbst Sonden losschicken. Andere Spieler können trotzdem nehmen, was du laufen lässt.",
        },
        {
          question: "Hat Swarm MMO ein Ende?",
          answer:
            "Jede Galaxie hat eins: ihr Schwarzes Loch kollabieren zu lassen beendet sie und bringt einen dauerhaften Bonus. Das Spiel läuft in den anderen Galaxien weiter, und Prestige, Technologie und Credits kommen mit.",
        },
        {
          question: "Wie viel kostet Swarm MMO?",
          answer:
            "Nichts. Credits gibt es, aber sie kaufen Kosmetik und ein Interface-Panel, nie Produktion.",
        },
      ],
      wikiLinks: ["automation", "command-center", "prestige", "black-holes"],
    },
  ];
}
