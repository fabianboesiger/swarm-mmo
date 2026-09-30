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
    title: "Weltraum-MMO im Browser" + SUFFIX,
    description:
      "Swarm MMO ist ein kostenloses Weltraum-MMO im Browser, ganz ohne Installation. Ein Vergleich mit Aufbauspielen mit Bauschleife und Echtzeit-Eroberungsspielen wie OGame und Galcon.",
    heading: "Weltraum-MMO im Browser",
    lead: "Die zwei Hälften des Genres, die vier Fragen, die sie trennen, und wo Swarm MMO steht.",
    introHtml: `
<p>Weltraumstrategie im Browser umfasst zwei recht verschiedene Arten von Spiel, und wer "ein Spiel wie früher" sucht, meint meist genau eine davon.</p>

<h2>Zwei Arten von Spiel</h2>
<p><b>Aufbauspiele mit Bauschleife.</b> Du hältst einen Planeten, stellst Gebäude in die Warteschlange, wartest, bis eine Mine fertig ist, und schickst Flotten, die Stunden später ankommen. OGame ist der Bezugspunkt, und das halbe Genre behält seine Form: mehrere Rohstoffe, ein Forschungsbaum, eine Bauschleife, eine Allianz zum Absprechen. Eine Sitzung sind ein paar Minuten Warteschlangen füllen, und gewartet wird ohnehin, ob du zusiehst oder nicht.</p>
<p><b>Echtzeit-Eroberungsspiele.</b> Du ziehst Einheiten von einem Planeten zum nächsten, und der Kampf entscheidet sich bei der Ankunft, in Sekunden. Galcon ist der Bezugspunkt. Produktion läuft automatisch, es gibt keine Warteschlange, und die einzige Entscheidung ist, wohin du schickst, was du schon hast. Eine Sitzung dauert so lange wie die Partie.</p>
<p>Swarm MMO ist die zweite Form auf der Uhr der ersten. Sonden sind der einzige Rohstoff und Ziehen der einzige Befehl, aber die Galaxie ist dauerhaft und geteilt: jeder Schwarm überquert eine Karte, um die zur selben Zeit andere Leute kämpfen, was es zu einem Weltraum-MMO macht und nicht zu einer abgeschlossenen Partie.</p>

<h2>Vier Fragen, die sich lohnen</h2>
<p>Screenshots sehen in diesem Genre alle gleich aus. Das hier sind die Unterschiede, die das Spielgefühl wirklich verändern.</p>
<p><b>Läuft es weiter, während du weg bist?</b> In Swarm MMO produziert ein Planet auf Stufe L jede Minute L Sonden, ob du verbunden bist oder nicht, bis Stufe ${b.maxPlanetLevel}, und nichts verfällt. Ein Planet kann eine Woche auf seinem Vorrat sitzen. Für die Planeten aller anderen gilt dasselbe, mit weniger zurückzukommen, als man verlassen hat, ist also ein normaler Ausgang und kein Fehler.</p>
<p><b>Kann man Stärke kaufen?</b> Credits kaufen Skins, Emotes, Farben und das Panel der Kommandozentrale, das ab ${b.commandCentreDayCredits} Credits für einen einzelnen Tag oder ${b.commandCentreCredits} Credits für ${b.commandCentreDays} Tage kostet. Sie kaufen nie Sonden, Produktion oder Kampfkraft. Ein Meteorit zahlt ${b.meteoriteReward} Credits und die drei Startaufgaben je ${b.questReward}, die Währung ist also ohne Geld erreichbar.</p>
<p><b>Hört es auf?</b> Viele Browser-Strategiespiele laufen in Runden und löschen am Ende jeder Runde alles. Swarm MMO hat keine Runden. Es hat eine Siegbedingung: halte jede Sonne einer Galaxie, nimm das Schwarze Loch in ihrem Kern ein, häufe dort ${b.collapseThreshold} Megasonden an und lass es kollabieren. Der Kollaps zerstört diese Galaxie samt deinen eigenen Planeten und erhöht dauerhaft die Energie, die danach jede Sonne in deinem Besitz produziert. Eine Galaxie kann auch von selbst enden: Ein Schwarzes Loch ohne Garnison wird an Tag ${b.instabilityDays} instabil und lässt die Galaxie irgendwann kollabieren, ohne dass jemand ausgezahlt wird.</p>
<p><b>Läuft es auf dem Handy?</b> Ziehen, Rahmenauswahl und die Radialmenüs sind für Touch genauso gebaut wie für die Maus, und die Seite lässt sich als Progressive Web App auf den Startbildschirm legen. Es gibt keine separate Mobilversion, die der Desktop-Version nachhinkt.</p>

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
      page: "like-ogame",
      slug: "wie-ogame",
      nav: "Spiele wie OGame",
      title: "Spiele wie OGame" + SUFFIX,
      description:
        "Was von OGame nach Swarm MMO mitkommt und was nicht: keine Bauschleife, ein Rohstoff, Flüge in Sekunden, und eine Galaxie, die man wirklich gewinnen kann.",
      heading: "Spiele wie OGame",
      lead: "Was mitkommt, was nicht, und wo sonst zu suchen ist.",
      body: `
<p>Wer OGame verlässt, sucht anderswo meist dieselben vier Dinge: ein Universum, das weiterläuft, während man ausgeloggt ist, eine Allianz zum Mitziehen, Angriffe mit echter Flugzeit, und nichts zu installieren. Swarm MMO hat alle vier. In fast jeder anderen Hinsicht ist es das kleinere und gröbere Spiel, und das ist die ehrliche Kurzfassung.</p>

<h2>Nebeneinander</h2>
<table>
<thead><tr><th></th><th>OGame</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Rohstoffe</td><td>Metall, Kristall, Deuterium, Energie</td><td>Sonden, und Energie aus Sonnen</td></tr>
<tr><td>Bauschleife</td><td>Kern des Spiels</td><td>Keine. Produktion läuft automatisch</td></tr>
<tr><td>Produktion offline</td><td>Ja</td><td>Ja, auf der höchsten Stufe ${b.maxPlanetLevel} Sonden pro Minute</td></tr>
<tr><td>Flugzeit</td><td>Minuten bis Stunden</td><td>Sekunden, mehr über eine Galaxiegrenze</td></tr>
<tr><td>Kampf</td><td>Flottenmischung, Runden, Trümmer</td><td>Der grössere Schwarm gewinnt, der Rest hält den Planeten</td></tr>
<tr><td>Bündnisse</td><td>Allianzen mit Rängen</td><td>Clans mit Rängen und geteilter Sicht</td></tr>
<tr><td>Ende</td><td>Endlos</td><td>Das Schwarze Loch einer Galaxie kollabieren lassen</td></tr>
<tr><td>Sitzung</td><td>Minuten, mehrmals am Tag</td><td>Minuten, oder automatisiert zwischen Besuchen</td></tr>
<tr><td>Installation</td><td>Browser</td><td>Browser</td></tr>
</tbody>
</table>

<h2>Was wirklich anders ist</h2>
<p>OGames Tiefe liegt in der Vorbereitung. Du entscheidest, was du baust, in welcher Reihenfolge, gegen welchen Nachbarn, und ein Raid ist die Auszahlung eines Plans von vor drei Tagen. Diese Maschinerie fehlt Swarm MMO ganz. Jeder Planet produziert dasselbe, jeder Befehl ist derselbe Befehl, und entschieden wird über wo und wann, nicht über was.</p>
<p>Der zweite Unterschied ist die Uhr. Ein Schwarm landet in Sekunden, eine Grenze kann sich also verschieben, während du zusiehst. Die langsame Uhr steckt woanders: Technologie wird mit Energie aus Sonnen gekauft, läuft bis Stufe ${b.maxTechLevel}, und ein vollständiger Durchlauf kostet ${b.techRunTotal} Energie, was ein Ziel in Tagen ist. Eine Galaxiegrenze zu überqueren kostet einen Anteil des Schwarms, der von der Gegenseite abhängt, bis hin zum ganzen Schwarm gegen eine Galaxie, die noch in ihren ersten ${b.gracePeriodDays} Tagen steht; die Karte hat also echte Entfernungen, obwohl nichts stundenlang fliegt.</p>

<h2>Was Swarm MMO nicht hat</h2>
<ul>
<li><b>Keine Spionage.</b> Du siehst, was auf einem Planeten steht, wenn er in deiner Sicht liegt; es gibt keine Spionagesonden und nichts zu verbergen.</li>
<li><b>Keine Flottenmischung.</b> Es gibt eine Einheit. Ein Kampf entscheidet sich daran, wie viele ankommen, nicht was ankommt.</li>
<li><b>Keinen Forschungsbaum dieser Tiefe.</b> Technologien sind eine Handvoll Zweige, gekauft mit Energie, kein Geflecht mit Voraussetzungen.</li>
<li><b>Keinen Handel, keinen Markt, keine Expeditionen.</b> Nichts wird von anderen Spielern gekauft, und es gibt keinen Ort, an den man eine Flotte schickt, ausser auf etwas.</li>
<li><b>Keine Monde und keine Trümmerfelder.</b> Ein zerstörter Schwarm lässt nichts zurück.</li>
</ul>
<p>Wenn genau das die Teile von OGame waren, die dir gefallen haben, liegen Hades' Star und Astro Empires näher; beide behalten die Warteschlangen und die Flottendetails. Für dieses Bedürfnis ist Swarm MMO das falsche Spiel, und es hat keinen Sinn, das anders darzustellen.</p>

<h2>Was mitkommt</h2>
<p>Die Gewohnheit, die am besten überträgt, ist der Blick auf die Grenze. Planeten, die neben deinen die Farbe wechseln, heissen, dass jemand in deine Richtung wächst, und die Antwort ist dieselbe wie immer: verstärke die, die du halten willst, und werte sie auf. Ein Upgrade kostet ${b.upgradeCostPerLevel} &times; Stufe&sup2; Sonden, also ${b.upgradeToLevel2} für Stufe 2, ${b.upgradeToLevel3} für Stufe 3, ${b.upgradeToLevel4} für Stufe 4, bis Stufe ${b.maxPlanetLevel}.</p>
<p>Clans funktionieren wie eine Allianz. Mitglieder teilen die Sicht, können die Planeten der anderen verstärken, und eine Galaxie gilt als erobert, wenn der Clan zusammen jede Sonne darin hält. Genau das macht das Schwarze Loch einnehmbar.</p>
<p><a href="${PLAY}">Spielen</a> kostet nichts und braucht kein Konto, die günstigste Art herauszufinden, ob dir der Tausch passt, sind also etwa fünf Minuten.</p>`,
      questionsHeading: "Fragen",
      faq: [
        {
          question: "Ist Swarm MMO wie OGame?",
          answer:
            "Im Aufbau ja: ein dauerhaftes geteiltes Universum, Produktion während du offline bist, Clans, und kein Client zu installieren. Im Detail nein: es gibt keine Bauschleife, einen Rohstoff statt vier, und Angriffe landen in Sekunden statt in Stunden.",
        },
        {
          question: "Hat Swarm MMO Bauschleife und Forschung wie OGame?",
          answer: `Keine Warteschlangen. Produktion läuft automatisch, und die Stufe eines Planeten bestimmt seine Rate. Technologien gibt es, gekauft mit Energie aus Sonnen in deinem Besitz und bis Stufe ${b.maxTechLevel}, aber sie sind eine Handvoll Zweige und kein Baum mit Voraussetzungen.`,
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
      page: "like-galcon",
      slug: "wie-galcon",
      nav: "Spiele wie Galcon",
      title: "Spiele wie Galcon" + SUFFIX,
      description:
        "Swarm MMO benutzt Galcons Ziehgeste in einer dauerhaften, geteilten Galaxie: keine Runden, keine Kapazitätsgrenze, tausende Spieler und eine Siegbedingung.",
      heading: "Spiele wie Galcon",
      lead: "Dieselbe Geste, auf einer Galaxie, die du mit allen teilst, statt in einer privaten Partie.",
      body: `
<p>Galcon ist das Spiel, das die Geste festgelegt hat: von einem eigenen Planeten auf einen fremden ziehen, und ein Teil dessen, was dort steht, fliegt hinüber und kämpft. Swarm MMO benutzt dieselbe Geste. Was es ändert, ist alles darum herum, und das ist eine Partie statt einer Mechanik.</p>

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
<p>Sonnen und Schwarze Löcher haben kein Galcon-Gegenstück. Eine Sonne zahlt Energie, Energie kauft Technologie, und Sonden auf eine Sonne werden bei der Ankunft im Verhältnis ${b.superProbeCost} zu 1 zu Supersonden. Supersonden werden an einem Schwarzen Loch erneut ${b.megaProbeCost} zu 1 zu Megasonden, und ${b.collapseThreshold} Megasonden auf einem Schwarzen Loch in deinem Besitz erlauben den Kollaps der Galaxie.</p>

<h2>Was Swarm MMO nicht hat</h2>
<ul>
<li><b>Keine Partien.</b> Es gibt nichts zu suchen und keine Lobby. Du startest in die laufende Karte.</li>
<li><b>Keine KI-Gegner.</b> Neutrale Planeten haben Garnisonen, aber absichtlich gegen dich spielt nur, wer ein Mensch ist.</li>
<li><b>Keine Einzelspieler-Kampagne und keinen Rätselmodus.</b></li>
<li><b>Keine feste Spieldauer.</b> Wer ein Spiel will, das innerhalb einer Tramfahrt fertig ist, sucht die falsche Form.</li>
</ul>
<p>Auralux und Eufloria behalten diese kurze, abgeschlossene Form am ehesten. Galcon selbst ist immer noch ihre sauberste Version.</p>

<h2>Einstieg mit Galcon-Gewohnheiten</h2>
<p>Das Muskelgedächtnis überträgt direkt, zwei Gewohnheiten brauchen eine Anpassung. Expandiere härter, als eine Partie es belohnen würde, denn jeder Planet verzinst sich, solange du ihn hältst. Und werte auf, was es in Galcon nicht gibt: ${b.upgradeCostPerLevel} &times; Stufe&sup2; Sonden kaufen eine Stufe, also ${b.upgradeToLevel2} für Stufe 2 und ${b.upgradeToLevel3} für Stufe 3, und eine höhere Stufe ist eine dauerhaft höhere Rate statt eines einmaligen Gewinns.</p>
<p><a href="${PLAY}">Spielen</a> im Browser, als Gast, ohne Installation.</p>`,
      questionsHeading: "Fragen",
      faq: [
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
      page: "idle",
      slug: "idle",
      nav: "Idle-Weltraumspiel",
      title: "Idle- & Incremental-Weltraumspiele" + SUFFIX,
      description:
        "Swarm MMO produziert offline, automatisiert seine eigene Expansion und nutzt den Kollaps einer Galaxie als Prestige-Ebene. Es ist zugleich PvP, was die meisten Idle-Spiele nicht sind.",
      heading: "Idle- und Incremental-Weltraumspiele",
      lead: "Was daran idle ist, was nicht, und wie ein Prestige-Durchlauf aussieht.",
      body: `
<p>Swarm MMO hat die drei Teile, aus denen ein Incremental-Spiel gebaut ist: eine Rate, die wächst, Automatisierung, die das Klicken abnimmt, und einen Reset, der sich bezahlt. Es hat ausserdem andere Spieler, die wegnehmen können, was die Rate produziert hat. Wenn dieser letzte Teil ein Ausschlussgrund ist, ist es nicht das richtige Spiel, und der Rest der Seite ändert daran nichts.</p>

<h2>Die Rate</h2>
<p>Jeder Planet in deinem Besitz produziert jede Minute Sonden, nach seiner Stufe: Stufe 1 macht 1, Stufe ${b.maxPlanetLevel} macht ${b.maxPlanetLevel}. Eine Stufe kostet ${b.upgradeCostPerLevel} &times; Stufe&sup2; Sonden, also ${b.upgradeToLevel2} für Stufe 2, ${b.upgradeToLevel3} für Stufe 3, ${b.upgradeToLevel4} für Stufe 4. Es gibt keine Kapazitätsgrenze und nichts verfällt, der Haufen wächst also nur, solange du ihn nicht ausgibst oder den Planeten verlierst.</p>
<p>Wachstum kommt aus zwei Quellen zugleich: mehr Planeten, und höhere Stufen auf denen, die du hast. Sonnen sind die dritte und zahlen Energie, die Technologie bis Stufe ${b.maxTechLevel} kauft, zum Preis von ${b.techRunTotal} Energie für einen vollständigen Durchlauf.</p>

<h2>Die Automatisierung</h2>
<p>Nach den ersten Minuten ist Klicken optional. Ein Planet kann sich selbst aufwerten, sobald er es sich leisten kann, und seine Sonden ab einer Schwelle zwischen ${b.thresholdMin} und ${b.thresholdMax} losschicken, entweder zur nächsten befreundeten Sonne oder auf ein Ziel, das du auf der Karte wählst. Sonnen tun eine Ebene höher dasselbe und speisen Supersonden ins Schwarze Loch ihrer Galaxie.</p>
<p>Die Kommandozentrale setzt eine dieser Einstellungen in einer Aktion über ein ganzes Reich, in Scheiben von bis zu ${b.commandBatchSize} Planeten. Das ist der Unterschied zwischen fünfzig Planeten und fünfhundert. Sie kostet ${b.commandCentreCredits} Credits für ${b.commandCentreDays} Tage, oder ${b.commandCentreDayCredits} Credits für einen einzelnen Tag.</p>

<h2>Die Prestige-Ebene</h2>
<p>Der Kollaps ist der Reset. Halte jede Sonne einer Galaxie, nimm das Schwarze Loch in ihrem Kern ein, häufe ${b.collapseThreshold} Megasonden darauf an und lass es kollabieren. Die Galaxie wird zerstört, deine Planeten darin eingeschlossen, und jede Sonne in deinem Besitz produziert danach dauerhaft mehr Energie. Prestige, Energie, Technologiestufen, Credits und Skins liegen auf dem Konto und überstehen jeden Kollaps.</p>
<p>Die Umwandlungskette macht aus einem Kollaps ein Projekt und keinen Kauf: Sonden werden an einer Sonne ${b.superProbeCost} zu 1 zu Supersonden, Supersonden an einem Schwarzen Loch ${b.megaProbeCost} zu 1 zu Megasonden, und alles unter einer ganzen Einheit kommt als nichts an. Eine Galaxiegrenze kostet einen Anteil des Schwarms, der mit dem Alter der Zielgalaxie sinkt, und hebt beide Schwellen mit ihm: alles in den ersten ${b.gracePeriodDays} Tagen einer Startgalaxie, so lange haben die Spieler, die darin gestartet sind, bevor jemand von aussen sie erreichen kann, danach ${b.borderTollDecayPctPerDay} Prozent weniger pro Tag, bis die Grenze ab Tag ${b.borderTollOpenDays} frei ist. Eine Galaxie ist immer ganz ohne Grenze, sodass sich immer irgendwo mit voller Stärke angreifen lässt.</p>

<h2>Wo es aufhört, ein Idle-Spiel zu sein</h2>
<ul>
<li><b>Deine Rate ist umkämpft.</b> Planeten können verloren gehen, während du offline bist. Automatisierung verteidigt und expandiert, garantiert aber nichts.</li>
<li><b>Der Reset braucht eine ganze Galaxie.</b> Ein Kollaps hängt daran, jede Sonne darin zu halten; Prestige ist eine Eroberung und keine Schwelle, die man durch Warten erreicht.</li>
<li><b>Die Zahlen bleiben klein.</b> Produktion ist linear in der Stufe, es gibt keine exponentielle Skalierung zum Zusehen. Wer einen Zähler auf 1e30 laufen sehen will, ist hier falsch.</li>
</ul>
<p>Mit dem Genre teilt es, dass Zeit ohne dich nicht verloren ist, und dass ein Reich, das gross genug ist, um mühsam zu werden, ein Reich ist, das du automatisieren kannst. <a href="${PLAY}">Spielen</a> im Browser, ohne Installation, ohne Konto.</p>`,
      questionsHeading: "Fragen",
      faq: [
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
          answer: `Planet-Upgrades, und Sonden ab einer Schwelle zwischen ${b.thresholdMin} und ${b.thresholdMax} an die nächste befreundete Sonne oder ein gewähltes Ziel. Sonnen können ihr Schwarzes Loch genauso speisen. Etwas einzunehmen, das niemandem gehört, braucht ein von Hand gewähltes Ziel oder die <a href="/de/wiki/command-center">Kommandozentrale</a>, die ein ganzes Reich in einer Aktion auf seine nächsten neutralen Nachbarn richten kann. Eine gespeicherte Abfrage der Kommandozentrale kann auch nach Zeitplan laufen.`,
        },
        {
          question: "Verliere ich Fortschritt, wenn ich aufhöre zu spielen?",
          answer:
            "Planeten können verloren gehen, was auf dem Konto liegt nicht. Prestige, Energie, Technologiestufen, Credits und Skins bleiben, und die Produktion läuft weiter, während du weg bist.",
        },
      ],
      wikiLinks: ["automation", "command-center", "prestige", "planets"],
    },
  ];
}
