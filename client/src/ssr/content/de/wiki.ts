// Das deutsche Wiki.
//
// Geschrieben für jemanden, der beim Spielen eine Frage hat, nicht für jemanden, der den
// Quelltext liest. Eine Seite sagt, was man tut, was es kostet und was passiert, und lässt
// weg, wie der Renderer zeichnet und welchen Sonderfall der Server zuerst prüft.
//
// Die Fliesstexte sind vertrauenswürdiges, von Hand geschriebenes HTML (absichtliche
// <b>/<table>) und werden roh eingesetzt. Alles andere auf einer Seite - Navigationstext,
// Titel, Beschreibung, Überschrift, Vorspann - wird als Text gerendert und escaped, steht
// hier also mit einem einfachen "&", nicht mit "&amp;".
//
// Zahlen kommen ausschliesslich aus `b`, damit eine geänderte Balance-Konstante alle
// Sprachen zugleich bewegt. Von Hand getippte gruppierte Zahlen fängt numbers.test.ts ab.
//
// Interne Links tragen das /de-Präfix: die Fliesstexte sind rohes HTML, also baut sie
// niemand aus einer Locale zusammen. i18n-routes.spec.ts prüft, dass jeder davon auflöst.
//
// Ohne JSX: die Playwright-Specs importieren dieses Modul.
import { PLAY_PATH } from "../../site.js";
import type { Balance } from "../numbers.js";
import type { WikiPage } from "../../types.js";

const SUFFIX = " — Swarm MMO Wiki";

export function wikiPages(b: Balance): WikiPage[] {
  return [
    {
      page: "getting-started",
      slug: "getting-started",
      nav: "Einstieg",
      title: "So spielst du Swarm MMO: erste Schritte" + SUFFIX,
      description:
        "So spielst du Swarm MMO: neutrale Planeten mit Sonden nehmen, die behaltenen ausbauen und das Schwarze Loch einer Galaxie kollabieren lassen, um zu gewinnen.",
      heading: "Einstieg",
      lead: "Ein kurzer Überblick über das Spiel für neue Spieler.",
      body: `
<p>Drück auf <a href="${PLAY_PATH}?lang=de">Spielen</a>, und du startest mit einem Heimatplaneten, umgeben von neutralen Planeten. Jeder Planet in deinem Besitz produziert mit der Zeit Sonden, und mit Sonden nimmst du weitere Planeten ein. Die Produktion läuft auf dem Server, läuft also weiter, und deine Planeten bleiben angreifbar, egal ob dein Browser verbunden ist.</p>
<p>Kommst du von OGame, Galcon oder einem anderen Weltraum-Strategiespiel, sagen die <a href="/de/weltraum-strategiespiele">Vergleichsseiten</a>, was mitkommt und was nicht.</p>
<h2>Deine ersten Züge</h2>
<ol>
<li><b>Nimm die Neutralen.</b> Zieh von deinem Heimatplaneten auf einen in der Nähe und schick Sonden. Jeder Planet, den du nimmst, erhöht deine Produktion, also expandiere früh. Auf einem Touchscreen tippst du deinen Planeten an, wählst <b>Senden</b> und tippst dann den neutralen Planeten an.</li>
<li><b>Achte auf deine Grenzen.</b> Andere Spieler starten in deiner Nähe. Planeten, die um dich herum die Farbe wechseln, bedeuten, dass jemand in deine Richtung expandiert. Die Galaxie, in der du startest, ist ihre ersten ${b.gracePeriodDays} Tage lang gegen Angriffe aus anderen Galaxien geschlossen, die Spieler, die mit dir darin starten, sind es nicht.</li>
<li><b>Werte auf.</b> Ein Planet auf Stufe 10 produziert zehnmal so viel wie einer auf Stufe 1. Werte die Planeten auf, die du halten willst.</li>
</ol>
<h2>Quests</h2>
<p>Fünf einmalige Quests decken diese ersten Züge ab. Die aktuelle steht im Chip <b>Nächstes Ziel</b> neben deinen Ressourcen oben links; bei Expandiere und Werte einen Planeten auf zeigt er eine Fortschrittsanzeige. Tipp den Chip an, um die ganze Questliste zu öffnen. Jede Quest zahlt einmalig <b>${b.questReward} Credits</b>, und eine Karte oben nennt die Belohnung und die nächste Quest. Die Karte markiert das Ziel der aktuellen Quest, und auf dem Handy zeigt ein Pfeil am Bildschirmrand darauf, solange es ausserhalb des Bildschirms liegt, und wer eine spätere Quest abschliesst, hat die früheren damit ebenfalls erledigt. Mit <b>Tutorial überspringen</b> in der Questliste setzt alle übrigen Quests auf erledigt und schaltet Clan, Technologie, Kommandozentrale und Anpassen sofort frei, doch übersprungene Quests zahlen keine Credits, auch später nicht.</p>
<ol>
<li><b>Erobere einen Planeten.</b> Besitze einen zweiten Planeten neben deinem Heimatplaneten.</li>
<li><b>Expandiere.</b> Besitze ${b.questExpandPlanets} Planeten.</li>
<li><b>Sammle Sonden.</b> Schick Sonden von einem deiner Planeten zu einem anderen deiner Planeten.</li>
<li><b>Werte einen Planeten auf.</b> Bring irgendeinen Planeten auf Stufe 2.</li>
<li><b>Erobere eine Sonne.</b> Schick Sonden auf eine Sonne; je ${b.superProbeCost} werden bei der Ankunft zu 1 Supersonde, der Rest geht verloren. Du brauchst mehr Supersonden, als auf der Sonne angezeigt werden (siehe <a href="/de/wiki/suns">Sonnen</a>).</li>
</ol>
<p>Während der ersten Quest ist dein Planet mit <b>Du</b> und das Ziel mit <b>Ziel</b> beschriftet, und eine Karte neben deinem Planeten führt durch den ersten Versand. Ist die erste Quest erledigt, zeigt ein Rundgang in vier Schritten die Ressourcenleiste, den Chip Nächstes Ziel, Reich und Hilfe. Hilfe kann ihn wiederholen.</p>
<p>Quest-Credits funktionieren auf einem Gastkonto. Um Credits auszugeben, braucht es eine bestätigte E-Mail (siehe <a href="/de/wiki/cosmetics">Credits &amp; Skins</a>).</p>
<p>Pro Netzwerk können höchstens <b>${b.guestCreationsPerIpPerDay}</b> neue Gastkonten pro Tag erstellt werden. Mit einer bestätigten E-Mail entfällt diese Grenze.</p>
<h2>Wieder da</h2>
<p>Nach fünf Minuten oder mehr Abwesenheit sagt dir eine Karte, wie lange du weg warst, wie viele Sonden deine Planeten etwa gebaut haben, was du erobert und verloren hast und was das nächste Ziel ist.</p>
<h2>Tipps</h2>
<p>Sobald die Quests erledigt sind, wird bei jedem Laden des Spiels ein Tipp zufällig ausgewählt und in der Bildschirmmitte gezeigt; er beginnt mit einem Einsteigertipp. <b>Nächster Tipp</b> geht die übrigen durch, <b>Schliessen</b> legt ihn bis zum nächsten Laden weg, und <b>Nicht mehr zeigen</b> beendet ihn dauerhaft. Das Kästchen im <b>Konto</b>-Panel schaltet ihn wieder ein.</p>
<h2>Alles verlieren</h2>
<p>Alle Planeten zu verlieren beendet das Spiel nicht. Sobald du nichts mehr besitzt, bietet dir ein Popup <b>Neustart</b> für ein neues Heimatsystem an, und derselbe <b>Neustart</b> im <b>Konto</b>-Panel steht schon vorher jederzeit bereit. So oder so bleiben Benutzername, Farbe, Credits, Technologie und Prestige erhalten.</p>
<h2>Wie du gewinnst</h2>
<p>Jede Galaxie hat ein <b>Schwarzes Loch</b> in ihrem Kern. Halte ${b.collapseSunControlPct}% der Sonnen der Galaxie, allein oder mit Clan-Verbündeten, erobere das Schwarze Loch, häufe dort <b>${b.collapseThreshold} Megasonden</b> an und lass es kollabieren.</p>
<p>Ein Kollaps zerstört die ganze Galaxie, deinen eigenen Besitz eingeschlossen, und erhöht dauerhaft die Energie, die jede Sonne in deinem Besitz produziert. Den Weg dorthin beschreibt <a href="/de/wiki/black-holes">Schwarze Löcher</a>, die Belohnung <a href="/de/wiki/prestige">Prestige</a>.</p>`,
      related: ["planets", "attacking", "black-holes", "prestige", "cosmetics"],
    },
    {
      page: "planets",
      slug: "planets",
      nav: "Planeten",
      title: "Planeten, Produktion & Upgrades" + SUFFIX,
      description:
        "Wie Planeten in Swarm MMO funktionieren: Sondenproduktion pro Minute, Planetenstufen, Upgrade-Kosten, und warum es keine Kapazitätsgrenze gibt.",
      heading: "Planeten",
      body: `
<p>Jeder Planet in deinem Besitz produziert pro Minute eine Sonde je Stufe: ein Planet auf <b>Stufe 1</b> eine, einer auf <b>Stufe 10</b> zehn. Es gibt <b>keine Kapazitätsgrenze</b>, und Sonden verfallen nie, ein Planet kann also beliebig lange auf einem Vorrat sitzen.</p>
<p>Die grosse Zahl auf einem Planeten sind seine Sonden. Seine Stufe ist der Ring aus ${b.maxPlanetLevel} Segmenten knapp ausserhalb des Rands, im Uhrzeigersinn von oben gefüllt; ist ein Upgrade bezahlbar, pulsiert das nächste Segment. Ein Planet mit <b>Auto-Aufwertung</b> trägt ein kleines Chevron-Abzeichen auf dem Ring. Ein Planet von dir ohne Relais, der nicht auf Auto-Aufwertung steht oder schon die höchste Stufe hat, trägt ein kleines Pause-Abzeichen.</p>
<h2>Aufwerten</h2>
<p>Klick einen deiner Planeten an, um seine Infos zu sehen oder ihn aufzuwerten. Ein Upgrade kostet <b>${b.upgradeCostPerLevel} &times; Stufe&sup2; Sonden</b>, gezählt von der Stufe aus, die du verlässt:</p>
<ul>
<li>${b.upgradeToLevel2} Sonden für Stufe 2</li>
<li>${b.upgradeToLevel3} Sonden für Stufe 3</li>
<li>${b.upgradeToLevel4} Sonden für Stufe 4, und so weiter bis Stufe ${b.maxPlanetLevel}</li>
</ul>
<p>Ein Upgrade bringt eine Sonde pro Minute mehr, es braucht also so viele Minuten, wie es Sonden gekostet hat: ${b.upgradeToLevel2} Minuten für Stufe 2, ${b.upgradeToLevel4} für Stufe 4. Werte die Planeten auf, die du voraussichtlich hältst, und steck den Rest in Expansion.</p>
<p>Schalt im Planetenmenü <b>Auto-Aufwertung</b> ein, und ein Planet wertet sich selbst auf, sobald er es sich leisten kann (siehe <a href="/de/wiki/automation">Automatisierung</a>). Ziehst du von einem anderen deiner Planeten mit gehaltenem <b>C</b>, schickt das genau die Sonden, die dieser noch für die nächste Stufe braucht; mit eingeschalteter Auto-Aufwertung erfolgt das Upgrade, sobald der Schwarm landet.</p>
<p>Unter dem Upgrade-Preis zeigt das Planetenmenü etwa, in wie vielen Minuten der Planet ihn bei seiner aktuellen Rate zahlen kann.</p>
<p>Die Ausnahme ist ein <a href="/de/wiki/meteorites">Meteorit</a>. Er produziert nichts und lässt sich nicht aufwerten.</p>`,
      related: ["getting-started", "attacking", "meteorites", "automation", "notifications"],
    },
    {
      page: "meteorites",
      slug: "meteorites",
      nav: "Meteoriten",
      title: "Meteoriten & Gratis-Credits" + SUFFIX,
      description:
        "Meteoriten sind zeitlich begrenzte Körper in Swarm MMO. Halte einen Meteoriten eine Stunde lang, und er bringt 1 Credit, ohne dass du Credits kaufen musst.",
      heading: "Meteoriten",
      lead: "Zeitlich begrenzte Körper, die dem, der sie am Ende hält, einen Credit bringen.",
      body: `
<p>In jeder Galaxie landet alle <b>${b.meteoriteSpawnMinutes} Minuten</b> ein Meteorit auf einem leeren Feld und bleibt <b>1 Stunde</b>. Hältst du ihn, wenn die Stunde um ist, bekommst du <b>${b.meteoriteReward} Credit</b>.</p>
<p>Er wird als unregelmässiger bernsteinfarbener Fels gezeichnet. Seine Stunde zeigen zwölf Fünf-Minuten-Segmente um ihn herum, die sich leeren, während die Zeit abläuft; darunter steht die Restzeit.</p>
<h2>Einen einnehmen</h2>
<p>Ein Meteorit startet neutral und wird eingenommen wie jeder andere Planet (siehe <a href="/de/wiki/attacking">Angriff &amp; Einnahme</a>). Was er kostet, hängt davon ab, wo er gelandet ist: Meteoriten in der äusseren Hälfte einer Galaxie halten <b>${b.neutralProbeRimMin} bis ${b.neutralProbeRimMax} Sonden</b>, und die Garnison steigt zum Kern hin, bis auf <b>${b.neutralProbeCoreMin} bis ${b.neutralProbeCoreMax} Sonden</b> im Zentrum. Die meisten landen in der äusseren Hälfte.</p>
<p>Er hat keine Stufe und produziert <b>keine Sonden</b>, seine Garnison ändert sich also nur, wenn Schwärme ankommen oder abfliegen. Aufwerten lässt er sich nicht, und eine <a href="/de/wiki/automation">Automatik</a> kann ihn nicht anvisieren, weil er innerhalb der Stunde weg wäre. Nimm einen von Hand.</p>
<h2>Die Auszahlung</h2>
<p>Wer den Meteoriten am Ende der Stunde besitzt, bekommt den Credit, und er verschwindet. Einer, den niemand genommen hat, oder einer, der wieder neutral wurde, zahlt nichts. Sonden, die auf ihm stehen, gehen mit ihm verloren, und Schwärme, die noch unterwegs sind, ebenfalls.</p>
<p>Meteoriten sind der stetige Weg zu Credits ohne Kauf, und sie funktionieren auf einem Gastkonto. Die übrigen Gratisquellen stehen unter <a href="/de/wiki/cosmetics">Credits &amp; Skins</a>.</p>`,
      related: ["planets", "attacking", "cosmetics"],
    },
    {
      page: "attacking",
      slug: "attacking",
      nav: "Angriff & Einnahme",
      title: "Angriff, Einnahme & Schwarmgeschwindigkeit" + SUFFIX,
      description:
        "Kampf in Swarm MMO: Schwärme starten, feindliche und neutrale Planeten einnehmen und die Startposition nutzen, um die Schwarmgeschwindigkeit zu steuern.",
      heading: "Angriff & Einnahme",
      body: `
<p>Zieh von deinem Planeten auf ein Ziel und lass los, um das Senderad zu öffnen und zu wählen, wie viele Sonden mitfliegen. Während du ziehst, zeigt der Cursor die <b>Flugzeit</b>. Innerhalb deiner Galaxie kommt jede Sonde an, es gibt also <b>keinen Verlust unterwegs</b>.</p>
<h2>Einnahme</h2>
<p>Deine Sonden kämpfen bei der Ankunft gegen die Verteidiger. Bleiben dir am Ende mehr Sonden, gehört der Planet dir. Gleichstand geht an den Verteidiger, für eine Einnahme braucht es also die Garnison plus eins. Sonden auf eigene Planeten oder die eines Verbündeten <b>verstärken</b> diese stattdessen.</p>
<p>Zu schlagen ist die Garnison bei der <b>Ankunft</b>, nicht die, die beim Start auf dem Planeten steht. Ein Verteidiger auf Stufe ${b.maxPlanetLevel} legt die ganze Flugzeit über ${b.maxPlanetOutput} Sonden pro Minute nach, und <a href="/de/wiki/energy-and-tech">Verteidigung</a> kann eine Garnison bis zum &times;${b.techMaxMult.defence}-Fachen zählen lassen.</p>
<p>Das Senderad rechnet das für dich aus. Ziehst du von einem einzelnen Planeten auf das Ziel und lässt los, öffnet sich das Rad genau auf der Menge, die das Ziel <b>einnimmt</b>, Wachstum, Verteidigung und deinen eigenen Angriff eingerechnet; eine Einnahme ist also Ziehen auf das Ziel, dann <b>Senden</b>. In der Mitte des Rings steht, wie viele Sonden losfliegen. Eine Leiste sagt in Worten, was der Versand bewirken würde, etwa "Erobert ihn, 3 kommen in 0:15 an" oder "Zu wenig, schicke mindestens 12", über den Knöpfen <b>Abbrechen</b>, <b>Wiederholen</b> und <b>Senden</b>. Ziehen am Ring richtet nur neu aus; Loslassen startet nichts, und es fliegt nichts los, bis du Senden oder Enter drückst. Halte stattdessen beim Ziehen <b>C</b>, um dieselbe Menge sofort loszuschicken, ohne dass sich das Rad öffnet. Bei einem eigenen Planeten oder dem eines Verbündeten gibt es nichts einzunehmen: Das Rad öffnet dort auf der Menge, die ihn auf die nächste Stufe bringt, und C schickt genau diese.</p>
<p>Die Marke gilt nur für eine einzelne Quelle. Mehrere Schwärme kommen als getrennte Gefechte an, und <a href="/de/wiki/energy-and-tech">Zähigkeit</a> gibt dem Verteidiger nach jedem einen Teil seiner Verluste zurück, ein Gruppenangriff hat also keine einzelne Zahl zum Anpeilen.</p>
<p>Ein Treffer schickt einen Ring in der Farbe des Angreifers vom Körper nach aussen, eintreffende Verstärkung einen Ring nach innen. In beiden Fällen schwebt die angekommene Zahl kurz nach oben. Der Umriss eines eroberten Körpers wird in der Farbe des neuen Besitzers neu gezeichnet, von der Seite aus, aus der der Schwarm kam.</p>
<p>Fliegt ein feindlicher Schwarm auf einen Planeten, eine Sonne, eine Basis oder ein Schwarzes Loch von dir oder einem Clanmitglied zu, trägt dieser Körper einen Countdown-Ring in der Farbe des Angreifers, der sich bis zur Landung leert, mit der Restzeit daneben. Er ist bei jeder Zoomstufe zu sehen und bleibt auch bei <b>Linien</b> auf <b>Aus</b>.</p>
<h2>Die Geschwindigkeit hängt vom Startort ab</h2>
<p>Die Schwarmgeschwindigkeit hängt davon ab, <b>wo der Schwarm startet</b>, nicht davon, wie viele Sonden er trägt. Schwärme vom Rand einer Galaxie fliegen mit bis zu <b>4&times;</b> der Grundgeschwindigkeit, Schwärme aus dem tiefen Kern mit nur <b>&frac14;&times;</b>. Ein langsamer Schwarm gibt dem Verteidiger mehr Zeit zu reagieren.</p>
<p>Sonden, die innerhalb weniger Sekunden nach einem früheren Schwarm vom selben Planeten auf dasselbe Ziel gestartet werden, schliessen sich diesem Schwarm an, solange er noch unterwegs ist, und treffen mit ihm ein, statt einen neuen Schwarm zu bilden.</p>
<h2>Eine andere Galaxie angreifen</h2>
<p>Eine neue Galaxie ist normalerweise ihre ersten ${b.gracePeriodDays} Tage lang <b>unerreichbar</b>. Jeder Start von aussen in sie hinein wird abgelehnt, und in solche Galaxien starten neue Spieler. Ihr Schwarzes Loch zählt die verbleibende Zeit herunter, und die Galaxie ist auf der Karte umrandet. Danach zeigt dieselbe Stelle den aktuellen Grenzzoll, der mit zunehmendem Alter der Galaxie gegen 0% sinkt. Eine Galaxie nimmt keine neuen Spieler mehr auf, sobald ihre Grenze öffnet.</p>
<p>Es gibt immer irgendwo etwas anzugreifen. Ist jede Galaxie mit noch freiem Platz noch geschützt, entsteht eine Galaxie ganz ohne Grenze: ohne Schutz, und ohne Zoll in jedem Alter, ein Schwarm kommt von überall also mit voller Stärke an. Dort startet niemand. Nimmst du ihr Schwarzes Loch, entsteht anderswo eine neue offene Galaxie, und die eroberte behält ihre offene Grenze für immer.</p>
<p>Danach wird beim Überqueren einer Galaxiengrenze ein Teil des Schwarms zerstört. Der Zoll beginnt bei 100% und sinkt mit dem Alter der Galaxie um ${b.borderTollDecayPctPerDay}% pro Tag, bis er ab Tag ${b.borderTollOpenDays} bei 0% liegt.</p>
<table>
<thead><tr><th>Alter der Galaxie</th><th>An der Grenze verlorener Schwarm</th></tr></thead>
<tbody>
${b.borderToll.map((row) => `<tr><td>${row.age}d</td><td>${row.loss}%</td></tr>`).join("\n")}
</tbody>
</table>
<p>Der Zoll gilt für Sonden, Supersonden und Megasonden gleichermassen, und für Automatiken bei jedem Feuern. Das Angriffsrad zeigt dir den aktuellen Wert, bevor du schickst.</p>
<p>Weil die Grenze vor der Umwandlung bei der Ankunft abgezogen wird, steigt mit dem Zoll auch der kleinste Angriff, der noch etwas landet. Am ersten Tag, an dem eine Grenze öffnet, bei 90% Verlust, kostet eine Supersonde <b>${b.superProbeCostFirstDayOpen} Sonden</b> und eine Megasonde <b>${b.megaProbeCostFirstDayOpen} Supersonden</b>. Kleinere Starts werden abgelehnt statt angenommen und verloren.</p>
<p>Oberhalb dieser Grenze geht nichts verloren: ein Versand wird auf das gekürzt, was umgewandelt wird, ${b.trimExampleSend} Sonden auf eine Sonne in deiner Galaxie starten also als ${b.trimExampleDelivered}, und der Planet behält ${b.trimExampleKept}.</p>`,
      related: ["planets", "meteorites", "suns", "strategy", "notifications"],
    },
    {
      page: "bases",
      slug: "bases",
      nav: "Basen",
      title: "Basen: Module, Energie und Verteidigung" + SUFFIX,
      description:
        "Eine Basis in Swarm MMO entsteht per Drag von einem Planeten auf eine leere Zelle und hat einen Modulplatz pro Stufe. Sie überlebt den Kollaps der Galaxie.",
      heading: "Basen",
      lead: "Eine Basis ist der einzige Körper, den du baust statt findest. Sie hat pro Stufe einen Modulplatz, den du mit einer Energiequelle, einem Radius für Feldeffekte, Starts oder einer härteren Garnison füllst. Sie gehört zu keiner Galaxie und bleibt stehen, wenn die Galaxie um sie herum zerstört wird.",
      body: `
<h2>Errichten</h2>
<p>Zieh von einem deiner Planeten auf eine leere Zelle. Damit entsteht eine Basis auf Stufe 1, die dir gehört und keine Supersonden hält. Das Errichten kostet nichts und schickt nichts.</p>
<p>In einer Galaxie, die noch in ihrer Schutzfrist ist, kannst du nur dann eine Basis errichten, wenn dir dort ein Planet gehört.</p>
<p>Eine leere Basis ist <b>ruhend</b>: Sie verzehrt nichts, liefert nichts, und ihre Feldeffekte tun nichts. Sie bleibt ruhend, bis du ihr Supersonden schickst. Solange sie leer ist, nimmt sie jeder ankommende feindliche Angriff ein, eine Basis, die in Reichweite eines Feindes errichtet wird, solltest du also sofort versorgen.</p>
<p>Du kannst immer nur eine ruhende Basis gleichzeitig haben. Der Platz wird frei, wenn du die Basis versorgst, wenn jemand sie einnimmt, wenn du sie über ihr Ringmenü aufgibst oder wenn sie verfällt: Eine Basis, die ${b.baseDormantExpiryHours} Stunden leer bleibt, wird entfernt.</p>
<p>Solange sie steht, wird nichts anderes je auf ihrer Zelle platziert: kein Planet und keine Sonne, die eine Galaxie erzeugt, und kein Meteorit.</p>
<h2>Unterhalt</h2>
<p>Eine versorgte Basis verzehrt <b>pro Minute so viele Supersonden, wie sie Stufen hat</b>, egal was darauf gebaut ist: ${b.baseMaxUpkeep} pro Minute auf Stufe ${b.maxPlanetLevel}. Sonden-Technologien gelten nicht für eine Basis, die vier <a href="/de/wiki/energy-and-tech">Basis-Technologien</a> schon.</p>
<h2>Plätze und Module</h2>
<p>Eine Basis hat <b>pro Stufe einen Modulplatz</b>, also bis zu ${b.maxPlanetLevel}. Sie wird ohne Module errichtet. Module gibt es in vier Linien mit je drei Schritten, und du baust entlang jeder Linie einen Schritt nach dem anderen. Die Platzzahl eines Schritts ist seine Gesamtzahl: Von der Raffinerie zum Generator braucht es einen Platz mehr, nicht zwei. Jeder Schritt behält alles, was der vorherige konnte.</p>
<table>
<thead><tr><th>Linie</th><th>Schritt</th><th>Plätze</th><th>Öffnet bei</th><th>Wirkung</th></tr></thead>
<tbody>
<tr><td rowspan="3">Energie</td><td>Raffinerie</td><td>${b.energyStepSlots[0]}</td><td>Umwandlung ${b.techNeedStart}</td><td>${b.energyStepPerMin[0]} Energie pro Minute</td></tr>
<tr><td>Generator</td><td>${b.energyStepSlots[1]}</td><td>Terraforming ${b.techNeedStep}</td><td>${b.energyStepPerMin[1]} Energie pro Minute</td></tr>
<tr><td>Reaktor</td><td>${b.energyStepSlots[2]}</td><td>Raffination ${b.techNeedThird}</td><td>${b.energyStepPerMin[2]} Energie pro Minute</td></tr>
<tr><td rowspan="3">Radius</td><td>Leuchtfeuer</td><td>${b.radiusStepSlots[0]}</td><td>Angriff ${b.techNeedStart}</td><td>Feldeffekte reichen ${b.radiusStepRadius[0]}</td></tr>
<tr><td>Array</td><td>${b.radiusStepSlots[1]}</td><td>Bergung ${b.techNeedStep}</td><td>Reichweite ${b.radiusStepRadius[1]}</td></tr>
<tr><td>Projektor</td><td>${b.radiusStepSlots[2]}</td><td>Bombardement ${b.techNeedThird}</td><td>Reichweite ${b.radiusStepRadius[2]}</td></tr>
<tr><td rowspan="3">Start</td><td>Werft</td><td>${b.launchStepSlots[0]}</td><td>Geschwindigkeit ${b.techNeedStart}</td><td>Startet Supersonden auf Sonnen und Schwarze Löcher</td></tr>
<tr><td>Warptor</td><td>${b.launchStepSlots[1]}</td><td>Navigation ${b.techNeedStep}</td><td>Starts können über jedes befreundete Warptor springen</td></tr>
<tr><td>Anker</td><td>${b.launchStepSlots[2]}</td><td>Express ${b.techNeedThird}</td><td>Ein Warptor; Sprünge, die hier austreten, verlieren ${b.anchorLossPct}% statt ${b.warpGateLossPct}%</td></tr>
<tr><td rowspan="3">Verteidigung</td><td>Bastion</td><td>${b.defenceStepSlots[0]}</td><td>Verteidigung ${b.techNeedStart}</td><td>Die Garnison zählt gegen Angreifer &times;${b.defenceStepMult[0]}</td></tr>
<tr><td>Zitadelle</td><td>${b.defenceStepSlots[1]}</td><td>Zähigkeit ${b.techNeedStep}</td><td>Die Garnison zählt gegen Angreifer &times;${b.defenceStepMult[1]}</td></tr>
<tr><td>Festung</td><td>${b.defenceStepSlots[2]}</td><td>Wälle ${b.techNeedThird}</td><td>Die Garnison zählt gegen Angreifer &times;${b.defenceStepMult[2]}</td></tr>
</tbody>
</table>
<p>Energie wird jede Minute geliefert, aber nur solange die Basis versorgt ist. Ein Reaktor passt auf eine Basis der Stufe ${b.energyStepSlots[2]}. Die Radius-Linie bestimmt, wie weit die <a href="/de/wiki/energy-and-tech">Feldeffekte</a> der Basis reichen, mit einem Projektor bis ${b.baseRadiusMax}. Eine Basis ohne Modul auf der Radius-Linie kann keinen Feldeffekt tragen. Ein Feldeffekt braucht zusätzlich zu den Linien ${b.fieldHelperSlots} Plätze, wenn er dir hilft, und ${b.fieldHinderSlots}, wenn er Feinde behindert. Die Start-Linie lässt sich nur auf einer versorgten Basis bauen.</p>
<p>Ein Schritt lässt sich erst bauen, wenn dein Technologiebaum ihn geöffnet hat, in der Spalte oben. Den ersten Schritt einer Linie zu bauen oder auf den nächsten aufzuwerten kostet nichts, ist aber endgültig: Ein Modul lässt sich nie entfernen oder zurückstufen. Ein gebautes Modul bleibt stehen, wenn sein Besitzer die Stufe, die es öffnet, nicht erreicht hat, tut aber nichts, bis er sie erreicht. Das gilt für eine eroberte oder verschenkte Basis und für deine eigene nach einem Technologie-Reset. Eine neutrale Basis hat keinen Besitzer, keines ihrer Module wirkt. Um neu anzufangen, gibst du die Basis auf und errichtest eine neue.</p>
<p><b>Werft.</b> Eine Basis mit Werft startet Supersonden auf Sonnen und Schwarze Löcher wie eine Sonne: Zieh von der Basis auf das Ziel, um das Senderad zu öffnen, oder wähle die Basis und klick das Ziel an. Im leeren Raum zwischen Galaxien fliegen ihre Schwärme mit Randgeschwindigkeit und zahlen den Grenzzoll der Zielgalaxie. <b>Express</b> macht sie schneller.</p>
<p><b>Warptor.</b> Jedes versorgte Warptor, das dir oder einem Clan-Verbündeten gehört, gehört zu einem gemeinsamen Netz. Startest du von einem eigenen Tor, hat das Senderad eine Auswahl <b>Sprung über</b> mit den versorgten befreundeten Toren. Sie beginnt beim Tor, das dem Ziel am nächsten liegt, oder bei keinem, wenn dein eigenes Tor näher ist. Ein Sprung vernichtet <b>${b.warpGateLossPct}%</b> der Ladung, bei einem Anker am Austrittstor ${b.anchorLossPct}%, und zahlt danach den üblichen Grenzzoll von der Galaxie des Starttors in die Galaxie des Austrittstors. Der Rest verlässt das Austrittstor sofort und fliegt mit dessen Geschwindigkeit weiter, wobei der Grenzzoll von der Galaxie des Austrittstors zum Ziel gezahlt wird; ein Start, der auf diese Weise zwei Grenzen überquert, zahlt also zwei Zölle. Ein Starttor im leeren Raum zahlt den vollen Zoll der Austrittsgalaxie; ein Austrittstor im leeren Raum überquert keine Grenze. In eine Galaxie mit 100% Zoll, etwa eine in der Schutzfrist, lässt sich nicht springen, ihre Tore stehen nicht zur Auswahl. Sprünge zwischen Toren derselben Galaxie kosten nur den Verlust. Der Schwarm bleibt deiner und stösst nie zur Garnison des Austrittstors, und das Tor eines Verbündeten zu nutzen kostet diesen nichts. Wer direkt auf einem befreundeten Tor landet, liefert den Rest nach Verlust und Zoll in dessen Garnison; so wandern Supersonden zwischen deinen eigenen Toren oder zu einem Verbündeten. Ein Warptor braucht eine Basis ab Stufe ${b.launchStepSlots[1]}, ein Anker eine ab Stufe ${b.launchStepSlots[2]}.</p>
<p>Eine Basis, die schon dort stand, wo eine neue Galaxie entstand, zählt nicht als in ihr liegend. Starts von einer solchen Basis in diese Galaxie, per Werft oder Warptor-Sprung, zahlen den Grenzzoll der Galaxie wie jeder Start von aussen und werden daher während der Schutzfrist abgelehnt. Eine Basis, die in einer bereits bestehenden Galaxie errichtet wird, zählt als in ihr liegend.</p>
<p>Basen, die vor den Modulen errichtet wurden, behalten die früheren Regeln, mit Energie nach Stufe und einem Radius gleich der Stufe, bis ihr Besitzer das erste Modul baut. Damit wechselt die Basis auf die Modulregeln, alle Plätze leer, und das Bau-Panel sagt das auch.</p>
<h2>Auf der Karte</h2>
<p>Jede Modullinie wird auf ihrer eigenen Seite des Sechsecks der Basis als einfache Blöcke gezeichnet, einer pro gebauter Stufe: Energie an der linken und rechten Ecke, Radius oben, Start unten (das Warptor fügt darunter einen Ring hinzu) und Verteidigung an den vier schrägen Kanten. Eine Basis ohne Bauten oder eine, die noch nach den früheren Regeln läuft, ist ein schlichtes Sechseck. Eine Reihe aus zehn kleinen Quadraten unter der Supersonden-Zahl zeigt die Modulplätze: Gefüllte Quadrate sind belegte Plätze, Quadrate mit Umriss sind frei, und blasse sind Plätze über der aktuellen Stufe. Eine ruhende oder neutrale Basis behält ihren gestrichelten Umriss und ihre abgedunkelten Module.</p>
<p>Auf der herausgezoomten Karte ist eine Basis ein gefülltes Sechseck, bei ruhenden und neutralen Basen ein hohles.</p>
<h2>Aufwerten</h2>
<p>Eine Stufe kostet <b>100 &times; Stufe&sup2; Supersonden</b>, aus der eigenen Garnison der Basis: ${b.baseUpgradeFirstStep} für die erste, ${b.baseUpgradeLastStep} für die letzte, ${b.baseUpgradeTotal} für den ganzen Aufstieg, oder etwa <b>${b.baseFinishedProbes} Sonden</b>. Jede Stufe bringt einen Modulplatz mehr. Module selbst kosten nichts.</p>
<h2>Ausgehen</h2>
<p>Gehen einer Basis die Supersonden aus, wird sie wieder ruhend. Sie behält ihre Stufe und alles, was darauf gebaut ist, und Nachschub, der schon unterwegs ist, kommt trotzdem an. Eine leere Basis ist leicht einzunehmen, halte sie also versorgt. Ist sie <b>${b.baseDormantExpiryHours} Stunden</b> lang leer, wird sie entfernt und du erhältst einen Logeintrag; ein Versorgen setzt die Uhr zurück.</p>
<p><b>Aufgeben</b> im Ringmenü der Basis verlangt eine Bestätigung. Eine leere Basis gibt deinen Platz für ruhende Basen sofort frei und wird entfernt, und ihre Zelle ist wieder frei. Eine versorgte Basis wird neutral: Du verlierst ihre Supersonden, sie zahlt niemandem etwas, und sie wird entfernt, sobald sie leer ist. Eine Basis, auf die Schwärme zufliegen, bleibt leer und neutral auf ihrer Zelle, bis diese ankommen; der erste, der landet, nimmt sie mit seinen Supersonden ein, und sobald nichts mehr auf sie zufliegt, wird sie entfernt.</p>
<p>Startest du neu, werden deine Basen freigegeben. Eine Basis, die niemandem gehört, leert sich und verschwindet, sobald sie leer ist.</p>
<h2>Versorgen</h2>
<p>Schick Sonden von einem Planeten auf sie, genauso wie du sonst auch verstärkst; sie werden bei der Ankunft im Verhältnis ${b.superProbeCost} Sonden pro Supersonde umgewandelt. Richte die Weiterleitung eines Planeten auf sie, und dieser Planet versorgt sie weiter.</p>
<h2>Basis-Weiterleitungen</h2>
<p>Jede versorgte Basis kann Supersonden an eine deiner Basen oder die eines Clan-Verbündeten schicken, von Hand oder per Weiterleitung. Zieh von der Basis auf die Zielbasis; das Senderad öffnet sich, und sein <b>Wiederholen</b>-Knopf setzt eine Weiterleitung, die feuert, sobald die Garnison die gewählte Schwelle erreicht. Dafür braucht es keine Werft. Der Schwarm reist wie ein Werft-Start, im leeren Raum mit Randgeschwindigkeit und mit Grenzzoll, und Express gilt. Eine Weiterleitung wird gelöscht, wenn die Basis erobert oder verschenkt wird. Eine Sonne oder ein Schwarzes Loch zu erreichen braucht weiterhin eine Werft.</p>`,
      related: ["planets", "suns", "attacking", "energy-and-tech", "automation"],
    },
    {
      page: "suns",
      slug: "suns",
      nav: "Sonnen",
      title: "Sonnen & Supersonden" + SUFFIX,
      description:
        "Sonnen sind die energieerzeugenden Ziele in Swarm MMO. Nimm sie mit Supersonden ein, verteidige sie und leite Verstärkung zwischen ihnen weiter.",
      heading: "Sonnen",
      lead: "Sonnen produzieren die Energie, die Technologie bezahlt. Sie werden als gefüllte Scheibe in der Farbe ihres Besitzers mit Strahlen darum gezeichnet; der schwach getönte Kreis mit gestricheltem Rand ist ihr Radius, den nur die Ortsfilter der Kommandozentrale nutzen.",
      body: `
<h2>Eine Sonne nehmen</h2>
<p>Zieh von einem deiner Planeten auf eine Sonne und wähle, wie viele Sonden mitfliegen. Bei der Ankunft werden je <b>${b.superProbeCost} Sonden zu 1 Supersonde</b>, und ein Versand wird auf eine ganze Zahl davon gekürzt, ein Angriff braucht also mindestens ${b.superProbeCost} Sonden. Die Supersonden kämpfen gegen die Garnison der Sonne; gewinnst du, gehört die Sonne dir, samt ihren Energieeinkünften.</p>
<p>Zwei Dinge verschieben diesen Preis. Die Technologie <a href="/de/wiki/energy-and-tech">Umwandlung</a> macht eine Supersonde billiger. Ein Angriff über eine Galaxiengrenze macht sie teurer, bis zu ${b.superProbeCostFirstDayOpen} Sonden direkt nachdem die Grenze öffnet (siehe <a href="/de/wiki/attacking">Angriff &amp; Einnahme</a>).</p>
<h2>Eine Sonne halten</h2>
<p>Sonnen produzieren selbst keine Supersonden, die Garnison einer Sonne ist also immer nur das, was du ihr geschickt hast. Jeder Angriff zehrt daran, und eine umkämpfte Sonne wechselt nach wiederholten Angriffen den Besitzer. Ihre Einnahme braucht immer mehr Supersonden, als sie hält, ganz gleich, wie hoch deine <a href="/de/wiki/energy-and-tech">Angriff</a>-Stufe ist: Eine Sonne kämpft ohne Technologie auf beiden Seiten.</p>
<h2>Sonnenschwärme</h2>
<p>Zieh von einer deiner Sonnen auf eine andere, um Supersonden weiterzuleiten; so hältst du eine Front versorgt. Sie fliegen wie gewöhnliche Schwärme, mit einer Geschwindigkeit nach der Lage der Quellsonne in ihrer Galaxie, und kämpfen bei der Ankunft. Über eine Grenze zahlen sie denselben Zoll wie alles andere.</p>`,
      related: ["energy-and-tech", "black-holes", "prestige", "attacking", "notifications"],
    },
    {
      page: "black-holes",
      slug: "black-holes",
      nav: "Schwarze Löcher",
      title: "Schwarze Löcher & Prestige" + SUFFIX,
      description:
        "Das Schwarze Loch im Kern einer Galaxie ist das Endgame von Swarm MMO: erobere jede Sonne, häufe Megasonden an und lass es kollabieren.",
      heading: "Schwarze Löcher & Prestige",
      lead: "Im Zentrum jeder Galaxie sitzt ein Schwarzes Loch. Eines kollabieren zu lassen ist das Endgame, und es zerstört die Galaxie, die du dafür erobert hast.",
      body: `
<p>Ein Schwarzes Loch wird als schwarze Scheibe mit farbigem Ring gezeichnet, umgeben von gestrichelten Ringen, die nach innen fallen, und bleibt sichtbar, egal wie weit du hinauszoomst. Es startet neutral und hält eine Garnison aus <b>Megasonden</b>. Gehört es dir, benennt sein Name (siehe <a href="/de/wiki/cosmetics">Credits &amp; Skins</a>) auch seine Galaxie, zu sehen auf der Galaxienscheibe in der am weitesten herausgezoomten Ansicht.</p>
<p>Solange sich von aussen nichts in ihre Galaxie hineinschicken lässt, steht die verbleibende Zeit unter der Garnisonszahl, und die Galaxie ist umrandet, auch wenn du so weit hinauszoomst, dass einzelne Körper nicht mehr gezeichnet werden. Das dauert ${b.gracePeriodDays} Tage, wenn eine Galaxie geschützt entsteht; danach zeigt dieselbe Stelle stattdessen den aktuellen Grenzzoll, der mit zunehmendem Alter der Galaxie auf 0% sinkt (siehe <a href="/de/wiki/attacking">Angriff &amp; Einnahme</a>). Eine ohne Grenze entstandene Galaxie hat weder Umrandung noch Restzeit-Anzeige, und ihre Anzeige beginnt sofort mit dem Warten auf Instabilität. Das Schwarze Loch einer geschützten Galaxie hat zusätzlich in einigem Abstand einen gestrichelten cyanfarbenen Ring.</p>
<p>Sobald der Zoll bei 0% steht, zählt die Anzeige stattdessen bis zur Instabilität herunter, danach bis zu dem Moment, in dem die Garnison aufgebraucht ist. Diese letzte Anzeige ist bernsteinfarben, und eine instabile Galaxie ist in der am weitesten herausgezoomten Ansicht ebenfalls bernsteinfarben umrandet. Welche der drei Angaben gerade dransteht, steht in dieser Ansicht auch in der Mitte der Galaxienscheibe, wo das Schwarze Loch selbst nicht mehr gezeichnet wird. Ein instabiles Schwarzes Loch wird bernsteinfarben, seine Ringe fallen schneller, und sein äusserer Ring bricht in Stücke. Beim Kollaps einer Galaxie rasen die Ringe nach innen und das Schwarze Loch schliesst sich; ein gewonnener Kollaps schickt einen weissen Ring nach aussen.</p>
<h2>Angreifen</h2>
<p>Nur Sonnen und Basen mit <a href="/de/wiki/bases">Werft</a> können ein Schwarzes Loch angreifen. Zieh von einer deiner <b>Sonnen</b> oder Werften, dann werden bei der Ankunft je <b>${b.megaProbeCost} Supersonden zu 1 Megasonde</b>, ein Angriff braucht also mindestens ${b.megaProbeCost} Supersonden. Schlägst du die Garnison, gehört das Schwarze Loch dir.</p>
<p>Du kannst ein Schwarzes Loch in jeder Galaxie angreifen, auch aus einer anderen heraus, wo der Grenzzoll das Minimum direkt nachdem die Grenze öffnet auf bis zu <b>${b.megaProbeCostFirstDayOpen} Supersonden</b> hebt.</p>
<h2>Kollabieren lassen</h2>
<p>Ein Kollaps braucht drei Dinge gleichzeitig:</p>
<ul>
<li>Das Schwarze Loch gehört dir.</li>
<li>Am Schwarzen Loch sind <b>${b.collapseThreshold} Megasonden</b> stationiert, das sind ${b.collapseThresholdSuperProbes} Supersonden oder ${b.collapseThresholdProbes} Sonden. Megasonden entstehen nur aus Supersonden, die von einer Sonne oder einer Werft geschickt werden, und werden bei der Ankunft im Verhältnis ${b.megaProbeCost} zu 1 umgewandelt. Jeder feindliche Angriff zehrt an der Garnison.</li>
<li>Du und deine Clan-Verbündeten haltet <b>${b.collapseSunControlPct}% der Sonnen der Galaxie</b>. Sonnen anderer Spieler und neutrale Sonnen zählen gegen dich.</li>
</ul>
<p>Das Menü des Schwarzen Lochs listet diese Bedingungen und zeigt, wie nah du an jeder bist. Jeder Spieler, der es öffnet, sieht sie, nicht nur der Besitzer. Sobald alle drei gelten, wähle <b>Kollabieren</b>; das Bestätigen braucht das angehakte Kästchen <b>Mir ist bewusst, dass dies nicht rückgängig gemacht werden kann</b>.</p>
<h2>Was ein Kollaps bringt</h2>
<p>Eine <a href="/de/wiki/prestige">Prestige</a>-Stufe und sonst nichts: keine Energie, keine Credits. Jede Stufe gibt jeder Sonne in deinem Besitz überall im Universum dauerhaft eine Energie pro Minute mehr. Jeder Clan-Verbündete, der mindestens eine Sonne in der Galaxie hält, bekommt ebenfalls eine Stufe, je eine, egal wie viele Sonnen er hielt. Prestige bleibt nach einem Neustart oder einer Eliminierung erhalten.</p>
<h2>Was ein Kollaps zerstört</h2>
<p>Die ganze Galaxie: jeden Planeten samt Name und Automatiken, ihre Meteoriten, jede Sonne und das Schwarze Loch selbst samt seiner Garnison von ${b.collapseThreshold} oder mehr Megasonden. Automatiken anderswo, die auf einen Körper in der Galaxie zielen, werden ebenfalls entfernt. Da du die Galaxie erobern musstest, um so weit zu kommen, ist das meiste davon dein eigenes, und dein Einkommen sinkt, bis du wieder aufgebaut hast. Technologie, Energie, Credits, Clans und Prestige bleiben unberührt.</p>
<h2>Instabilität</h2>
<p>${b.instabilityDays} Tage nach der Entstehung einer Galaxie wird ihr Schwarzes Loch <b>instabil</b> und beginnt, seine eigene Garnison aufzuzehren: zuerst ${b.consumptionStartPerDay} Megasonde pro Tag, danach verdoppelt sich die Rate jeden Tag.</p>
<table>
<thead><tr><th>Tage instabil</th><th>Megasonden pro Tag</th><th>Sonden pro Tag</th><th>Bisher aufgezehrt</th></tr></thead>
<tbody>
${b.blackHoleConsumption.map((row) => `<tr><td>${row.days}</td><td>${row.ratePerDay}</td><td>${row.rateProbes}</td><td>${row.total}</td></tr>`).join("\n")}
</tbody>
</table>
<p>Eine Megasonde sind ${b.probesPerMegaprobe} Sonden, zwei Umwandlungsstufen tief, weshalb die Spalte Sonden pro Tag diejenige ist, die du der Produktion deiner Planeten gegenüberstellst.</p>
<p>Erreicht die Garnison 0, kollabiert die Galaxie genau wie bei einem Kollaps durch einen Spieler, jeder Planet und jede Sonne darin zerstört, nur dass niemand eine Prestige-Stufe erhält.</p>
<p>Das Schwarze Loch muss dir gehören, damit du es füttern kannst: Ein feindlicher Angriff zieht von der Garnison ab, statt sie aufzufüllen. Eine Galaxie zu halten heisst, ihr Schwarzes Loch zu halten.</p>
<p>Klickst du ein Schwarzes Loch an, das dir gehört, nennt das Menü die verbleibende Zeit der Garnison, die nächsten Megasonden, die abgezogen werden, und wann, sowie den Verbrauch des kommenden Tages, den eine Zufuhr treffen muss, um die Garnison zu halten.</p>
<p>Eine Galaxie, die niemand mit einer Garnison versorgt, ist an Tag ${b.instabilityDays} verloren. Eine aktiv gehaltene hält etwa einen Monat durch, und mehr zu halten bringt kaum zusätzlichen Nutzen: Die Rate verdoppelt sich täglich, sodass eine vervierfachte Produktion den Tag des Kollapses nur um etwa zwei verschiebt. Jeder Planet der Scheibe auf Höchststufe kommt auf Tag ${b.fullDiskLifetimeDays}.</p>
<p>Ein Vorrat von ${b.collapseThreshold} Megasonden, wie ihn ein belohnter Kollaps braucht, hält allein etwa ${b.collapseThresholdDaysAtOnset} Tage durch, ohne dass etwas nachkommt.</p>
<p>Neue Galaxien entstehen, sobald die bestehenden sich füllen, und eine Galaxie, die auf die eine oder andere Art endet, gibt ihren Platz frei.</p>
<p>Eine ohne Grenze entstandene Galaxie altert nach derselben Uhr wie jede andere, sie wird also ebenfalls an Tag ${b.instabilityDays} instabil. Geht sie unter, tritt anderswo eine neue offene Galaxie an ihre Stelle.</p>`,
      related: ["prestige", "suns", "energy-and-tech", "clans", "notifications"],
    },
    {
      page: "prestige",
      slug: "prestige",
      nav: "Prestige",
      title: "Prestige: dauerhaft mehr Energie pro Sonne" + SUFFIX,
      description:
        "So funktioniert Prestige in Swarm MMO: Jeder Galaxie-Kollaps deines Clans bringt jeder deiner Sonnen dauerhaft 1 Energie pro Minute mehr, in jeder Galaxie.",
      heading: "Prestige",
      lead: "Prestige ist alles, was ein Galaxienkollaps einbringt. Es erhöht die Energie, die jede Sonne in deinem Besitz produziert, dauerhaft und überall.",
      body: `
<p>Du bekommst eine Prestige-Stufe, jedes Mal wenn du ein <a href="/de/wiki/black-holes">Schwarzes Loch</a> kollabieren lässt, und auch dann, wenn ein Clan-Verbündeter eines in einer Galaxie kollabieren lässt, in der du eine Sonne hältst. Eine Sonne produziert dann <b>1 + deine Prestige-Stufe</b> Energie pro Minute für dich: 1 vor deinem ersten Kollaps, 2 danach, 3 nach dem zweiten. Die Zahl der Stufen ist nicht gedeckelt, und der Bonus gilt für jede Sonne, die du hältst, nicht nur für die in der kollabierten Galaxie.</p>
<table>
<thead><tr><th>Prestige</th><th>Energie pro Sonne und Minute</th><th>Einkommen aus ${b.prestigeSampleSuns} Sonnen</th></tr></thead>
<tbody>
${b.prestigeIncome.map((row) => `<tr><td>${row.level}</td><td>${row.perSun}</td><td>${row.income} / Min.</td></tr>`).join("\n")}
</tbody>
</table>
<h2>Eine Stufe verdienen</h2>
<p>Ein Kollaps verlangt, dass dir das Schwarze Loch mit <b>${b.collapseThreshold} Megasonden</b> Garnison gehört und ${b.collapseSunControlPct}% der Sonnen der Galaxie dir oder einem Clan-Verbündeten. Alle drei Bedingungen listet <a href="/de/wiki/black-holes">Schwarze Löcher</a>. Du bekommst die Stufe unabhängig davon, ob du selbst eine Sonne dort besessen hast, da dir das Schwarze Loch gehörte.</p>
<h2>Was ein Kollaps kostet</h2>
<p>Der Kollaps löscht die Galaxie: jeden Planeten und jede Sonne darin, deine eingeschlossen, samt ihren Automatiken, dazu das Schwarze Loch mit seiner Garnison. Besitz in anderen Galaxien bleibt unberührt, und niemand fliegt aus dem Spiel. Bleibt dir gar nichts, bietet dir ein Popup <b>Neustart</b> für ein frisches Heimatsystem an. Bau stattdessen von dem wieder auf, was du anderswo hältst, oder wähle jederzeit im Kontopanel <b>Neustart</b>.</p>
<p>Eine Galaxie kann auch von selbst kollabieren: ${b.instabilityDays} Tage nach ihrer Entstehung wird ihr Schwarzes Loch instabil und beginnt, seine eigene Garnison aufzuzehren. Läuft diese Garnison leer, kollabiert die Galaxie auf die gleiche Weise, nur wird niemand ausgezahlt. Eine Galaxie über Tag ${b.instabilityDays} hinaus zu halten heisst, ihr Schwarzes Loch zu füttern (siehe <a href="/de/wiki/black-holes">Schwarze Löcher</a>).</p>
<p>Prestige, dein Energieguthaben, Technologiestufen, Credits und Skins hängen am Konto und überleben einen Kollaps so oder so.</p>
<p>Ob du besser dastehst als vorher, hängt davon ab, wie viele deiner Sonnen in dieser Galaxie standen. Bei Prestige 0 steigt die Rate von 1 auf 2, du kannst also bis zur <b>Hälfte</b> deiner Sonnen verlieren und verdienst immer noch mehr. Bei Prestige 1 liegt die Schwelle bei einem Drittel, bei Prestige 2 bei einem Viertel, und sie wird enger. Die Sondenproduktion trifft es härter, denn nur neue Expansion bringt die Planeten zurück.</p>
<h2>Warum spätere Stufen sich lohnen</h2>
<p>Jede Stufe bringt dieselbe eine Energie pro Sonne, der erste Kollaps verdoppelt deine Rate und der zehnte legt 10% darauf. Was die späteren trotzdem lohnend macht, ist der Technologiebaum: ein einzelner Ausbau auf Stufe ${b.maxTechLevel} kostet ${b.techRunTotal} Energie (siehe <a href="/de/wiki/energy-and-tech">Energie &amp; Technologie</a>).</p>
<h2>Prestige im Clan</h2>
<p>Verbündete Sonnen zählen zur Sonnenbedingung, ein <a href="/de/wiki/clans">Clan</a> kann eine Galaxie also gemeinsam erobern, und die Stufe wird auf dieselbe Weise ausgezahlt: Jeder, der beim Kollaps eine Sonne in der Galaxie hält, bekommt eine, dazu wer das Schwarze Loch besass. Ein Mitglied, das dort nichts hielt, bekommt nichts. Die Sonnen des Clans über die Galaxie zu verteilen lohnt sich deshalb mehr, als sie zu konzentrieren.</p>
<h2>Wo du es siehst</h2>
<p>Deine eigene Stufe und die Rate, die sie dir gibt, stehen im <b>Technik</b>-Panel neben deinem Energieguthaben. Die Karte eines anderen Spielers zeigt <b>Kollabierte Galaxien</b>, sobald er eine hat. Die Kollaps-Bestätigung nennt die Rate vorher und nachher.</p>`,
      related: ["black-holes", "energy-and-tech", "clans", "suns"],
    },
    {
      page: "energy-and-tech",
      slug: "energy-and-tech",
      nav: "Energie & Technologie",
      title: "Energie & Technologiebaum" + SUFFIX,
      description:
        "Energie ist die Forschungswährung von Swarm MMO, aus Sonnen und Basen. Gib sie in einem Baum aus: Sonden-Technologien, Basis-Technologien, Feldeffekte.",
      heading: "Energie & Technologiebaum",
      body: `
<h2>Energie</h2>
<p>Sonnen sind die wichtigste Energiequelle: jede Sonne in deinem Besitz bringt <b>1 Energie pro Minute</b> auf dein Guthaben, zu sehen im <b>Technik</b>-Panel. Das <a href="/de/wiki/black-holes">Schwarze Loch</a> einer Galaxie kollabieren zu lassen zahlt keine Energie direkt, es erhöht stattdessen diese Rate dauerhaft um eins pro Sonne (siehe <a href="/de/wiki/prestige">Prestige</a>). Energie wird im Clan nie geteilt.</p>
<p>Eine <a href="/de/wiki/bases">Basis</a> mit Energiemodul ist die andere Energiequelle: Sie liefert, solange sie versorgt ist, eine feste Rate pro Minute statt einer Prestige-Rate. <b>Raffination</b> erhöht, was deine Basen zahlen.</p>
<h2>Der Baum</h2>
<p>Das <b>Technik</b>-Panel ist ein Baum, der bei Konstruktion beginnt. Vier Ketten führen davon weg, jede mit zwei Sonden-Technologien und danach einer Basis-Technologie. Tiefer im Baum öffnet jede Basis-Technologie acht <b>Feldeffekte</b> und die späteren Schritte der Modullinien von Basen. Jede Technologie läuft bis <b>Stufe ${b.maxTechLevel}</b>, und du kannst alle besitzen: Nichts schliesst etwas anderes aus. Zieh den Baum, um ihn zu verschieben; Kneifen, Strg + Scrollen oder die Tasten - und + zoomen. Normales Scrollen scrollt die Seite.</p>
<table>
<thead><tr><th>Erste Sonden-Technologie</th><th>Zweite Sonden-Technologie</th><th>Basis-Technologie</th></tr></thead>
<tbody>
<tr><td>Umwandlung</td><td>Terraforming</td><td>Raffination</td></tr>
<tr><td>Angriff</td><td>Bergung</td><td>Bombardement</td></tr>
<tr><td>Verteidigung</td><td>Zähigkeit</td><td>Wälle</td></tr>
<tr><td>Geschwindigkeit</td><td>Navigation</td><td>Express</td></tr>
</tbody>
</table>
<p>Die erste Stufe einer Technologie braucht ihren Vorgänger auf einer Mindeststufe. Die erste Technologie jeder Kette braucht <b>Konstruktion ${b.techNeedStart}</b>, jede weitere Technologie einer Kette <b>Stufe ${b.techNeedStep}</b> in der davor, und ein Feldeffekt <b>Stufe ${b.techNeedField}</b> in der Technologie, an der er hängt: bei Helfern die zweite Sonden-Technologie der Kette, bei Behinderern die Basis-Technologie. Sobald du eine Stufe besitzt, bleibt die Technologie offen, was immer du sonst ausgibst.</p>
<h2>Sonden-Technologien</h2>
<p>Sonden-Technologien wirken auf alle deine Planeten und Schwärme, wo immer sie sind. Der Radius einer Sonne oder Basis spielt keine Rolle, und die Sonne oder Basis eines Verbündeten gibt dir nichts. Die Werte sind klein: Geschwindigkeit, Konstruktion, Verteidigung und Angriff erreichen auf Stufe ${b.maxTechLevel} &times;${b.techMaxMult.velocity}, die anderen ${b.techMaxPct.toughness}%. Basen und Sonnen kämpfen ohne Sonden-Technologie, auf beiden Seiten.</p>
<ul>
<li><b>Konstruktion (+${b.techConstructionPct}%/Stufe):</b> deine Planeten produzieren Sonden schneller.</li>
<li><b>Geschwindigkeit (+${b.techVelocityPct}%/Stufe):</b> deine Schwärme fliegen schneller, egal ob von einem Planeten oder von einer Sonne gestartet.</li>
<li><b>Verteidigung (+${b.techDefencePct}%/Stufe):</b> wird dein Planet angegriffen, zählt seine Garnison mehr. Das <a href="/de/wiki/attacking">Senderad</a> eines Angreifers liest deine Stufe und markiert die höhere Schwelle, das hier kauft dir also Sonden und keine Überraschung.</li>
<li><b>Angriff (+${b.techAssaultPct}%/Stufe):</b> Sonden zählen mehr, wenn dein Schwarm einen Planeten oder einen Meteoriten angreift. Dasselbe <a href="/de/wiki/attacking">Senderad</a> liest deine Stufe und markiert die niedrigere Schwelle. Angriff und Verteidigung auf gleicher Stufe heben sich genau auf. Die Garnison einer Sonne kämpft ohne jede Technologie, weder auf deiner noch auf ihrer Seite, darum braucht ihre Einnahme immer mehr als ihre volle Garnison.</li>
<li><b>Zähigkeit (${b.techToughnessPct}%/Stufe):</b> wehrt dein Planet einen Angriff ab, überlebt dieser Anteil der Sonden, die er sonst verloren hätte. Gegen eine Welle einzelner Schwärme summiert sich das.</li>
<li><b>Bergung (${b.techSalvagePct}%/Stufe):</b> nimmt dein Schwarm einen Planeten ein, kommt dieser Anteil der beim Durchbrechen verbrauchten Sonden der neuen Garnison zugute. Zähigkeit für den Angreifer, und sie greift bei jeder Einnahme statt nur dann, wenn du angegriffen wirst.</li>
<li><b>Navigation (${b.techNavigationPct}%/Stufe):</b> deine Schwärme verlieren beim Wechsel in eine andere Galaxie so viel weniger. Eine Galaxie in ihrer Schutzfrist ist geschlossen und nicht bloss teuer, keine Stufe öffnet sie.</li>
<li><b>Terraforming (${b.techTerraformingPct}%/Stufe):</b> deine Planeten zahlen so viel weniger für ihre nächste Stufe, auf Stufe ${b.maxTechLevel} kostet ein Planet der Stufe 1 also ${b.upgradeToLevel2AtMaxTerraforming} statt ${b.upgradeToLevel2} Sonden. Automatiken warten ebenfalls auf den ermässigten Preis.</li>
<li><b>Umwandlung (${b.techConversionPct}%/Stufe):</b> Supersonden kosten weniger in der Umwandlung, auf Stufe ${b.maxTechLevel} also ${b.superProbeCostAtMaxConversion} statt ${b.superProbeCost} Sonden. Automatiken zahlen den vollen Preis.</li>
</ul>
<h2>Basis-Technologien</h2>
<p>Die letzte Technologie jeder Kette wirkt nur auf deine Basen und bringt je ${b.techRefiningPct}% pro Stufe, auf Stufe ${b.maxTechLevel} &times;${b.techMaxMult.refining}.</p>
<ul>
<li><b>Raffination:</b> deine Basen zahlen entsprechend mehr Energie.</li>
<li><b>Bombardement:</b> Schwärme, die von deinen Basen starten, zählen im Kampf mehr.</li>
<li><b>Wälle:</b> die Garnisonen deiner Basen zählen beim Verteidigen mehr, zusätzlich zum Multiplikator der Verteidigungs-Linie.</li>
<li><b>Express:</b> Schwärme, die von deinen Basen starten, fliegen schneller.</li>
</ul>
<h2>Feldeffekte</h2>
<p>Ein Feldeffekt wird auf einer deiner <a href="/de/wiki/bases">Basen</a> gebaut und wirkt in deren Radius. Er braucht eine versorgte Basis mit einem Radius-Schritt, genug freie Plätze (${b.fieldHelperSlots} für einen Helfer, ${b.fieldHinderSlots} für einen Behinderer) und mindestens Stufe 1 dieses Feldeffekts. Er ist dauerhaft. Der Radius ist das, was der Radius-Schritt erreicht: ${b.radiusStepRadius[0]}, ${b.radiusStepRadius[1]} oder ${b.radiusStepRadius[2]} Rastereinheiten.</p>
<p>Ein Helfer wirkt auf deine eigenen Planeten und Schwärme. Ein Behinderer wirkt auf Spieler, die weder du noch deine Clan-Verbündeten sind; neutrale Körper bleiben unberührt. Habitat, Aufmarsch, Bunker und Beschleuniger sind Helfer, Siphon, Durchbruch, Schild und Abfangfeld die passenden Behinderer.</p>
<table>
<thead><tr><th>Feldeffekt</th><th>Braucht</th><th>Im Radius</th></tr></thead>
<tbody>
<tr><td>Habitat</td><td>Terraforming ${b.techNeedField}</td><td>Deine Planeten produzieren mehr</td></tr>
<tr><td>Siphon</td><td>Raffination ${b.techNeedField}</td><td>Feindliche Planeten produzieren weniger</td></tr>
<tr><td>Aufmarsch</td><td>Bergung ${b.techNeedField}</td><td>Schwärme, die du von dort startest, greifen härter an</td></tr>
<tr><td>Durchbruch</td><td>Bombardement ${b.techNeedField}</td><td>Feindliche Garnisonen verteidigen weniger, wenn du oder deine Clan-Verbündeten sie angreifen</td></tr>
<tr><td>Bunker</td><td>Zähigkeit ${b.techNeedField}</td><td>Deine Planeten verteidigen besser</td></tr>
<tr><td>Schild</td><td>Wälle ${b.techNeedField}</td><td>Feindliche Schwärme, die dort landen, greifen weniger an</td></tr>
<tr><td>Beschleuniger</td><td>Navigation ${b.techNeedField}</td><td>Schwärme, die du von dort startest, fliegen schneller</td></tr>
<tr><td>Abfangfeld</td><td>Express ${b.techNeedField}</td><td>Feindliche Schwärme mit Ziel auf einen Körper dort fliegen langsamer</td></tr>
</tbody>
</table>
<p>Eine Basis gibt +${b.fieldEffectPct}% pro Stufe des Feldeffekts, auf Stufe ${b.maxTechLevel} also &times;${b.fieldEffectMax}; ein Behinderer teilt durch denselben Wert. Die Stufe ist die seines Besitzers. Eine ruhende oder neutrale Basis tut nichts.</p>
<p>Wo sich die Radien mehrerer deiner Basen überlagern, zählt die stärkste voll, und jede weitere Basis bringt ${b.fieldStackNextPct}% der vorigen: die zweite ${b.fieldStackNextPct}% ihres Bonus, die dritte ${b.fieldStackThirdPct}% und so weiter. Ein Stapel bringt nie mehr als das ${b.fieldStackLimit}-Fache seiner besten Basis. Ein Helfer und ein Behinderer gleicher Stärke am selben Ort heben sich auf.</p>
<h2>Die gemeinsame Grenze</h2>
<p>Produktion, Angriff, Verteidigung und Schwarmgeschwindigkeit bekommen je einen Multiplikator aus Sonden-Technologien und Feldeffekten zusammen. Dieses Produkt wird zwischen <b>&times;${b.techCapLo} und &times;${b.techCapHi}</b> gehalten. Der Garnison-Multiplikator der Verteidigungs-Linie und die Basis-Technologien liegen ausserhalb.</p>
<h2>Was eine Stufe kostet</h2>
<p>Eine Technologiestufe kostet <b>${b.techCostPerLevel} &times; das Quadrat der Stufe, die du kaufst</b>, in Energie, mal einem Faktor, der davon abhängt, wo die Technologie im Baum sitzt. Bei &times;1 sind das ${b.techCostLevel1} für Stufe 1, ${b.techCostLevel2} für Stufe 2, ${b.techCostLevel3} für Stufe 3, ${b.techCostLevel5} für Stufe 5 und ${b.techCostMaxLevel} für Stufe ${b.maxTechLevel}.</p>
<table>
<thead><tr><th>Technologie</th><th>Faktor</th><th>Stufe 1</th></tr></thead>
<tbody>
<tr><td>Konstruktion</td><td>&times;${b.techTierCost[0].mult}</td><td>${b.techTierCost[0].level1}</td></tr>
<tr><td>Umwandlung, Angriff, Verteidigung, Geschwindigkeit</td><td>&times;${b.techTierCost[1].mult}</td><td>${b.techTierCost[1].level1}</td></tr>
<tr><td>Terraforming, Bergung, Zähigkeit, Navigation</td><td>&times;${b.techTierCost[2].mult}</td><td>${b.techTierCost[2].level1}</td></tr>
<tr><td>Raffination, Bombardement, Wälle, Express</td><td>&times;${b.techTierCost[3].mult}</td><td>${b.techTierCost[3].level1}</td></tr>
<tr><td>Habitat, Aufmarsch, Bunker, Beschleuniger</td><td>&times;${b.techTierCost[4].mult}</td><td>${b.techTierCost[4].level1}</td></tr>
<tr><td>Siphon, Durchbruch, Schild, Abfangfeld</td><td>&times;${b.techTierCost[5].mult}</td><td>${b.techTierCost[5].level1}</td></tr>
</tbody>
</table>
<p>Konstruktion bis Stufe ${b.techNeedStart} kostet insgesamt ${b.techCostConstructionToStart} Energie, und mit Umwandlung ${b.techNeedStart}, die die Raffinerie öffnet, sind es ${b.techCostRefineryPath}. Ein Ausbau mit Faktor &times;1 ganz auf Stufe ${b.maxTechLevel} kostet ${b.techRunTotal}, der ganze Baum ${b.techTreeTotal}, das tiefe Ende des Baums ist also ein Langzeitziel für Spieler mit mehreren Kollapsen. Das ist getrennt von den Upgrade-Kosten eines <a href="/de/wiki/planets">Planeten</a>, die in Sonden bezahlt werden.</p>
<h2>Forschungswarteschlange</h2>
<p>Ist die <a href="/de/wiki/command-center">Kommandozentrale</a> gemietet, kann das <b>Technik</b>-Panel Stufen für dich kaufen. <b>In die Warteschlange</b> in den Details einer Technologie hängt ihre nächste Stufe ans Ende der Warteschlange. Jeder Eintrag ist eine Stufe, dieselbe Technologie kann mehrmals eingereiht werden, und die Warteschlange fasst bis zu <b>${b.researchQueueMax}</b> Stufen. Eine noch gesperrte Technologie lässt sich einreihen, wenn ein früherer Eintrag sie freischaltet.</p>
<p>Die Einträge werden strikt der Reihe nach gekauft, zum normalen Preis der Stufe. Der erste Eintrag wartet, bis du die Energie dafür hast, und kein Eintrag dahinter überholt ihn. Gekauft wird einmal pro Minute, wenn die Sonnen ihre Energie zahlen, und sofort, wenn du die Warteschlange änderst und der erste Eintrag bezahlbar ist. Einträge lassen sich nach oben oder unten verschieben, entfernen oder alle auf einmal leeren. Jede Stufe, die die Warteschlange kauft, schreibt eine Zeile ins Ereignisse-Panel unter dem Typ Kommandozentrale.</p>
<p>Solange die Miete der Kommandozentrale abgelaufen ist, pausiert die Warteschlange und behält ihre Einträge; sie läuft weiter, sobald du wieder mietest, und zum Leeren brauchst du keine Miete. Das Zurücksetzen des Technologiebaums oder das Erstatten einer Technologie leert die Warteschlange.</p>
<h2>Basismodule im Baum</h2>
<p>Die Schritte der Modullinien von Basen öffnen sich im selben Baum, kostenlos, sobald ihre Technologiestufen erreicht sind: der erste Schritt einer Linie bei Stufe ${b.techNeedStart} der ersten Technologie ihrer Kette, der zweite bei ${b.techNeedStep} der zweiten, der dritte bei ${b.techNeedThird} der Basis-Technologie. <a href="/de/wiki/bases">Basen</a> hat die ganze Liste. Ein Modul wirkt nur, solange sein Besitzer die Stufe erreicht hat, die es öffnet.</p>`,
      related: ["suns", "prestige", "black-holes", "cosmetics"],
    },
    {
      page: "clans",
      slug: "clans",
      nav: "Clans",
      title: "Clans & Bündnisse" + SUFFIX,
      description:
        "Gründe einen Clan in Swarm MMO oder tritt einem bei. Clanmitglieder verstärken die Planeten der anderen, statt sie anzugreifen, und teilen Prestige.",
      heading: "Clans",
      body: `
<p>Gründe einen Clan im Clan-Panel, oder nimm die Einladung eines anderen Spielers an. Um einen Clan zu gründen oder ihm beizutreten, braucht es eine bestätigte E-Mail-Adresse; ein Gastkonto reicht nicht. Clanmitglieder gelten als <b>Verbündete</b>, Schwärme auf ihre Planeten verstärken diese also, statt sie anzugreifen. Du kannst jeweils nur in einem Clan sein. Ein Clan fasst bis zu <b>${b.clanMaxMembers} Mitglieder</b>, den Gründer eingeschlossen, und sein Name darf bis zu ${b.clanNameMax} Zeichen lang sein; zwei Clans können nicht gleich heissen, unabhängig von der Gross- und Kleinschreibung. Einladungen zählen nicht zum Limit, aber sie anzunehmen schlägt fehl, sobald der Clan voll ist. Der Gründer und die von ihm ernannten Anführer können Einladungen verschicken und zurückziehen; nur der Gründer kann Mitglieder entfernen, Rollen ändern oder den Clan auflösen, und er kann den Clan nicht verlassen, ohne ihn aufzulösen. Einen Clan zu verlassen, ein Mitglied zu entfernen und einen Clan aufzulösen fragen zuerst nach einer Bestätigung; beim Auflösen muss zusätzlich das Kästchen <b>Mir ist bewusst, dass dies nicht rückgängig gemacht werden kann</b> angehakt sein. Der Clan-Chat liegt im Clan-Panel unter dem Namen des Clans und ist nur sichtbar, solange du in einem Clan bist.</p>
<p>Energie wird nicht geteilt. Dein Guthaben, deine <a href="/de/wiki/energy-and-tech">Technologiestufen</a> und dein Prestige bleiben beim Beitreten und Verlassen auf deinem eigenen Konto, und der Beitritt bringt dir keine Energie. Die Stufen eines Verbündeten gelten nie für dich. Ein Clan ändert, wohin deine Basen senden können: Eine Basis-Weiterleitung kann eine Basis eines Clan-Verbündeten anvisieren, und deine Feldeffekte, die Feinde behindern, lassen verbündete Planeten und Schwärme in Ruhe.</p>
<p>Das <a href="/de/wiki/black-holes">Schwarze Loch</a> einer Galaxie kollabieren zu lassen verlangt, <b>${b.collapseSunControlPct}% der Sonnen</b> darin zu halten, und Sonnen deiner Clanmitglieder zählen dafür mit. Ein Clan nimmt eine Galaxie viel schneller als ein Einzelspieler, und eine umkämpfte Galaxie ist anders kaum zu nehmen.</p>
<p>Die <a href="/de/wiki/prestige">Prestige</a>-Stufe aus einem Kollaps geht an jedes Mitglied, das eine Sonne in dieser Galaxie hält, sowie an das Mitglied, dem das Schwarze Loch gehörte. Ein Mitglied, das dort nichts hält, bekommt nichts, es lohnt sich also, dass jedes Mitglied eine eigene Sonne nimmt, statt eines alle halten zu lassen.</p>
<p>Ein Clanmitglied kann auf jeden Planeten, jede Sonne, Basis oder jedes Schwarze Loch, eigen oder fremd, eine <b>Markierung</b> setzen: Angriff, Verteidigung oder Versorgung. Sie erscheint als farbige Flagge mit Beschriftung auf diesem Körper, für jedes Clanmitglied, bei jeder Zoomstufe, und bleibt ${b.clanMarkerMinutes} Minuten stehen. Ein Körper trägt pro Clan eine Markierung, eine neue ersetzt sie. Jedes Mitglied kann gleichzeitig ${b.clanMarkerMax} aktiv haben; das Ersetzen einer eigenen zählt nicht. Eigene Markierungen entfernst du selbst, ein Anführer kann jede entfernen. Die übrigen Mitglieder erhalten einen Logeintrag und eine Benachrichtigung, und das Clan-Panel listet die aktiven Markierungen. Spieler ausserhalb des Clans sehen nichts.</p>
<p>Die Weiterleitungs-Automatik eines Planeten kann jede Basis anvisieren, auch die eines Clan-Verbündeten.</p>
<p>Clans können <b>Nichtangriffspakte</b> schliessen, verwaltet im Abschnitt <b>Nichtangriffspakte</b> des Clan-Panels. Der Gründer und die Anführer können einem anderen Clan durch Eingabe seines Namens einen Pakt anbieten, ein an den eigenen Clan gerichtetes Angebot annehmen, ein Angebot ablehnen oder zurückziehen und einen Pakt kündigen. Solange ein Pakt gilt, können Mitglieder der beiden Clans einander keine Sonden auf Planeten, Sonnen, Basen, Meteoriten oder Schwarze Löcher schicken, weder zum Angreifen noch zum Verstärken. Die Karte lehnt so einen Start mit einem Hinweis ab, und Weiterleitungen auf einen Körper des Partners werden entfernt. Ein Schwarm, der an einem Körper des Paktpartners ankommt, weil das Ziel während des Flugs den Besitzer gewechselt hat, geht verloren, und beide Spieler erhalten einen Protokolleintrag. Ein Pakt kann nicht angeboten oder angenommen werden, solange einer der beiden Clans einen Schwarm zu einem Körper des anderen unterwegs hat. Dazu zählen auch Schwärme von und zu ehemaligen Mitgliedern, die noch an den Pakt gebunden sind, sodass ein neuer Pakt nie einen bereits fliegenden Schwarm vernichtet. Auch die Kommandozentrale überspringt solche Ziele. Angebote werden nur beim Clan protokolliert, der sie erhält.</p>
<p>Jeder der beiden Clans kann einen Pakt jederzeit kündigen, er bindet aber beide Clans noch ${b.clanNapNoticeHours} Stunden nach der Kündigung. In dieser Zeit kann jeder der Clans anbieten, ihn zu erneuern, und der andere kann annehmen, womit er wiederhergestellt ist. Wer einem Clan beitritt, fällt sofort unter dessen Pakte. Beitreten kannst du nicht, solange in einer der beiden Richtungen ein Schwarm zwischen dir und jemandem unterwegs ist, den diese Pakte erfassen, auch bei gekündigten, noch laufenden Pakten und bei ehemaligen Mitgliedern, die nach dem Austritt noch gebunden sind. Andere Angriffe spielen keine Rolle, und nach einem abgelehnten Beitritt bleibt die Einladung bestehen. Wer einen Clan verlässt, ausgeschlossen wird oder dessen Clan aufgelöst wird, bleibt ${b.clanNapNoticeHours} Stunden lang in beide Richtungen an dessen Pakte gebunden, oder bis der Pakt endet, falls das früher ist. Ein erneuter Beitritt hebt das nicht auf. Ein Pakt macht die Clans nicht zu Verbündeten: Feldeffekte, die Sonnenkontrolle beim Kollaps und Warptore bleiben unverändert, nur Angreifen und Verstärken sind gesperrt. Wird ein Clan aufgelöst, erhält der andere Clan sofort einen Protokolleintrag.</p>`,
      related: ["black-holes", "prestige", "strategy", "energy-and-tech", "notifications"],
    },
    {
      page: "strategy",
      slug: "strategy",
      nav: "Strategie & Karten",
      title: "Mehrfachauswahl & Kartenlesen" + SUFFIX,
      description:
        "Steuere viele Planeten auf einmal mit der Mehrfachauswahl und lies Farben, Linien und Zähler der Karte, um Bedrohungen in Swarm MMO zu erkennen.",
      heading: "Strategie & Karten",
      body: `
<h2>Mehrfachauswahl</h2>
<p>Du kannst mehrere deiner Planeten auf einmal befehligen. Eine Auswahl baust du auf zwei Arten auf:</p>
<ul>
<li>Klick einen deiner Planeten, eine deiner Sonnen, eines deiner Schwarzen Löcher oder eine deiner Basen an und wähle <b>Wählen</b>, dann dasselbe auf weiteren.</li>
<li>Schalte unten rechts <b>Auswahl</b> ein (oder drück <b>B</b>) und zieh über deine Planeten. Eine Leiste zeigt "Zieh über deine Planeten, um sie auszuwählen"; ein Rahmen ersetzt die Auswahl, der Schalter <b>Zur Auswahl hinzufügen</b> auf der Leiste oder die Shift-Taste an der Tastatur erweitert sie. <b>Fertig</b> oder der Knopf Auswahl schaltet den Modus aus. <b>Strg-Ziehen</b> zeichnet einen Rahmen, ohne den Modus einzuschalten. Fängt ein Rahmen mehr als eine Art, wählt er zuerst deine Planeten; hält er keinen davon, deine Sonnen, oder deine Schwarzen Löcher, wenn er auch davon keine hält. Basen wählt er nie.</li>
</ul>
<p>Die Anzeige unten auf der Karte zeigt, wie viele gewählt sind, und <b>Leeren</b> hebt die Auswahl auf; ein Doppelklick auf leeren Raum oder <b>Escape</b> tut dasselbe. Solange eine Auswahl aktiv ist, zieht ein Körper unter dem Zeiger eine Linie von jeder gewählten Quelle, mit dem, was ankäme, und der Dauer.</p>
<p>Klick einen Planeten oder eine Sonne an, um sie von <b>allen</b> gewählten Planeten oder Sonnen aus gleichzeitig anzugreifen. Der gewählte Prozentsatz fliegt von jedem einzelnen. Drück <b>Wiederholen</b> am Rad, um stattdessen die <b>Angriffsautomatik</b> für die ganze Gruppe zu setzen. Bei gewählten Basen öffnet ein Klick auf eine Sonne, ein Schwarzes Loch oder ein verbündetes Tor das Senderad für sie. Die Auswahl bleibt nach dem Abschicken bestehen, sodass du gleich das nächste Ziel wählen und wieder angreifen kannst. Eine Sendung von weniger als ${b.attackThresholdMin} Sonden von einem Planeten, weniger als ${b.thresholdMin} Supersonden von einer Sonne zu einem Schwarzen Loch oder weniger als ${b.sunSmallSendThreshold} zu einer anderen Sonne ist ein kleiner Schwarm. Jeder kleine Schwarm, den du sendest, ob vom Senderad, von mehreren Körpern gleichzeitig oder aus der Kommandozentrale, verbraucht einen Punkt eines Kontingents von ${b.smallSwarmAllowance}, das sich um ${b.smallSwarmRegenPerSec} pro Sekunde auffüllt. Ist es aufgebraucht, bleiben die übrigen kleinen Schwärme, wo sie sind, und der Rest der Sendung geht los. Grössere Schwärme und das Anschliessen an einen schon fliegenden Schwarm brauchen es nie. Ein leeres Kontingent allein pausiert dein Konto nicht, wohl aber wiederholtes Senden, während kleine Schwärme zurückgehalten werden. Jede Sekunde mit einer zurückgehaltenen manuellen Sendung (die Kommandozentrale zählt nicht) verbraucht einen Punkt eines zweiten Kontingents von ${b.heldSendBurst}, das sich alle ${b.heldSendRegenSec} Sekunden um einen Punkt auffüllt. Mehrere Sendungen in derselben Sekunde zählen einmal, ein paar Sekunden Abstand zwischen zurückgehaltenen Sendungen lösen also nie eine Pause aus.</p>
<p>Die Knöpfe der Anzeige wirken auf die ganze Auswahl. Bei Planeten erhöht <b>Aufwerten</b> die Stufe jedes Planeten, der es sich leisten kann, und <b>Auto-Aufwertung</b> schaltet die Upgrade-Automatik um. <b>AutoAus</b> entfernt die Angriffsautomatiken gewählter Planeten oder die Weiterleitungen gewählter Sonnen. Es ist immer nur eine Art gewählt: ein Planet, eine Sonne oder ein Schwarzes Loch löscht die anderen beiden aus der Auswahl.</p>
<h2>Zoomstufen</h2>
<p>Hinauszoomen nimmt in drei Schritten Details weg. Zuerst schrumpft jeder Körper auf eine Markierung, die seine Form behält: ein Punkt für einen Planeten, eine Raute für eine Sonne, ein Sechseck für eine Basis, ein kleines Dreieck für einen Meteoriten, eine schwarze Scheibe mit farbigem Ring für ein Schwarzes Loch. Deine untätigen Planeten werden hohl gezeichnet. Weiter draussen werden nur noch Sonnen, Schwarze Löcher und Meteoriten gezeichnet, eine Galaxie liest sich also als Punktwolke. Ganz aussen ist eine Galaxie eine einzelne Scheibe in der Farbe dessen, der ihr Schwarzes Loch hält, grau, solange es neutral ist. Eine kollabierte Galaxie hinterlässt ein leeres Stück Raster. Die Anzeige des Schwarzen Lochs rückt in die Mitte der Scheibe. Ein Pfeil zeigt von einer Galaxie auf eine andere oder von einer Galaxie auf eine Basis ausserhalb jeder Galaxie, solange ein Schwarm zwischen ihnen unterwegs ist. Er hat die Farbe des Absenders und ist gestaffelt wie die Schwarmlinien weiter unten: Angriffe auf dich oder deinen Clan sind am stärksten, Kämpfe zwischen anderen Spielern blass. Senden zwei Spieler entlang desselben Wegs, bekommt jeder einen Pfeil. Fliegen Schwärme in beide Richtungen, gibt es zwei Pfeile nebeneinander, einen pro Richtung. Er zeigt nicht, was die Schwärme tragen oder wie viele es sind, und er erscheint und verschwindet kurz nach Start und Ankunft der Schwärme.</p>
<h2>Eine Galaxie halten</h2>
<p>Eine Galaxie, die du behalten willst, braucht ab Tag ${b.instabilityDays} eine Garnison an ihrem Schwarzen Loch, denselben Vorrat, den ein belohnter Kollaps braucht (siehe <a href="/de/wiki/black-holes">Schwarze Löcher</a>).</p>
<p>Es gibt immer mindestens eine Galaxie mit freiem Platz, die von aussen erreichbar ist, ein etablierter Spieler muss also nie auf eine öffnende Grenze warten, um ein Ziel zu haben (siehe <a href="/de/wiki/attacking">Angriff &amp; Einnahme</a>).</p>
<h2>Karte</h2>
<p>Es gibt eine Karte. Körper sind in der Farbe ihres Besitzers getönt. Die Option <b>Karte nach Beziehung färben</b> im <b>Konto</b>-Panel, neben <b>Farbsehen</b>, färbt sie stattdessen nach Beziehung um: blau für dich, grün für deinen Clan, rot für alle anderen. Sie gilt bei jeder Zoomstufe. <b>Farbsehen</b> wechselt diese Farben auf eine Palette für Rot-Grün- oder Blau-Gelb-Farbenblindheit, oder auf hohen Kontrast.</p>
<p>Herausgezoomt werden Schwarmlinien gezeichnet, ausser <b>Linien</b> steht auf <b>Aus</b>, gestaffelt danach, wie sehr sie dich betreffen: Angriffe auf dich oder deinen Clan am stärksten und mit Pfeilspitze, dann deine eigenen Angriffe mit Pfeilspitze, dann deine Versorgung, dann Automatiken (blass, mit einem Richtungspfeil in der Mitte, nur wenn <b>Linien</b> sie anzeigt) und Kämpfe zwischen anderen Spielern als blasse Haarlinien.</p>
<p>Zwei Knöpfe unten rechts erscheinen, wenn sie etwas anzuzeigen haben. <b>Angriffe</b> mit einer Zahl bewegt die Kamera zum nächsten angegriffenen Körper von dir oder deinem Clan, der früheste zuerst; beim Darüberfahren zeigt er, wann der erste Angriff landet. <b>Untätig</b> mit einer Zahl bewegt sie zum nächsten deiner Planeten ohne Aufgabe. Jeder Klick springt zum nächsten in der Liste, und bei null verschwindet der Knopf.</p>
<p>Der Knopf <b>Linien</b> unten rechts, bei jeder Zoomstufe sichtbar, schaltet zwischen <b>Linien</b>, <b>Schwärme</b> und <b>Aus</b> weiter. <b>Schwärme</b> blendet Automatik-Linien (Dauerangriffe und Sonnenrelais) aus, lässt aber die Linien fliegender Schwärme stehen. <b>Aus</b> entfernt alle Linien, auch die von Angriffen auf dich; ein fliegender Schwarm erscheint sonst nur als seine wandernden Punkte mit Sondenzahl. Die Countdown-Ringe angegriffener Körper bleiben in jedem Modus sichtbar. Die Wahl wird im Browser gespeichert.</p>
<h2>Fokus-Panel</h2>
<p>Fokus, unter Reich in der Navigation, öffnet ein Panel, statt die Kamera direkt zu zentrieren. <b>Schnellfokus</b> macht, was die Taste bisher tat: auf deinen grössten Besitz zentrieren, ein Schwarzes Loch am schwersten gewichtet, dann eine Sonne oder eine Basis (beide halten Supersonden), dann ein Planet oder ein Meteorit, sonst das Objekt mit den meisten Sonden.</p>
<p>Deine eigenen ausgehenden Angriffe werden in deiner Farbe gezeichnet, nicht in Rot.</p>
<p>Darunter listen Reiter jeden Planeten, jede Sonne, jedes Schwarze Loch und jede Basis, die dir gehört, sowie jeden Meteoriten, den du hältst, dazu jede Sondenbewegung, an der du beteiligt bist: Angriffe und Verstärkungen, die du geschickt hast, Sonden, die zwischen deinen eigenen Planeten unterwegs sind, und Unterstützung oder Angriffe, die von jemand anderem eintreffen. Ein Klick auf einen Körper zentriert die Kamera darauf; ein Klick auf eine Bewegung zentriert auf die Sonden an ihrer aktuellen Position, wo auch immer sie sich gerade auf der Strecke befinden.</p>
<p>Jeder Körper-Reiter lässt sich filtern: nach ID oder Name, nach Stufenbereich (bei Planeten und Basen), nach einer Mindestanzahl Sonden, nach Galaxie, sobald du Körper in mehr als einer hältst, und nach Automatik: Auto-Upgrade oder Auto-Angriff bei einem Planeten, Relais bei einer Sonne. <b>Filter löschen</b> setzt das alles zurück. Die Spaltenköpfe, ID, Stufe, Sonden und Distanz zur Mitte der Ansicht, sortieren die Liste, und erneutes Klicken auf die sortierte Spalte kehrt die Reihenfolge um; eine Zeile über der Liste zeigt, wie viele Körper passen, etwa "12 von 40 Planeten". Filter und Sortierung bleiben erhalten, wenn du das Panel das nächste Mal öffnest. Jede Zeile hat ein Feld <b>Wählen</b>, das diesen Körper zu deiner Mehrfachauswahl hinzufügt; wählst du eine Art, fällt eine Auswahl einer anderen Art weg. Das Feld in der Kopfzeile wählt alle Körper, die zu den aktuellen Filtern passen, auf allen Seiten, und erneutes Anklicken hebt die Auswahl für alle auf; sind nur einige gewählt, zeigt es eine Teilmarkierung.</p>
<p>Jede Zeile eines Planeten, einer Sonne, eines Schwarzen Lochs und einer Basis hat links von der ID einen Stern. Ein Druck markiert den Körper, ein weiterer entfernt den Stern, und <b>Nur markierte</b> in den Filtern zeigt nur die markierten. Die Sterne sind in deinem Konto gespeichert und nur für dich sichtbar. Meteoriten lassen sich nicht markieren.</p>`,
      related: ["controls", "automation", "attacking"],
    },
    {
      page: "automation",
      slug: "automation",
      nav: "Automatisierung",
      title: "Automatisierung: Angriffe und Upgrades" + SUFFIX,
      description:
        "Was sich in Swarm MMO automatisieren lässt: Angriffe, Sonnen- und Basisverstärkung, Planeten-Upgrades. Alles läuft auf dem Server, auch bei geschlossenem Spiel.",
      heading: "Automatisierung",
      body: `
<p>Automatiken laufen auf dem Server, sie arbeiten also weiter, während das Spiel geschlossen ist.</p>
<p>Eine gespeicherte Abfrage der <a href="/de/wiki/command-center">Kommandozentrale</a> kann auch von selbst nach Zeitplan oder bei einem Ereignis laufen.</p>
<h2>Angriffsautomatik</h2>
<p>Ein Planet schickt seinen Vorrat immer dann an ein Ziel, wenn er eine Schwelle deiner Wahl erreicht, irgendwo zwischen <b>${b.thresholdMin} und ${b.thresholdMax} Sonden</b>. Die Untergrenze, die du setzen kannst, steigt mit der Stufe des Planeten selbst, bis zu <b>${b.thresholdMinAtMaxLevel}</b> bei Stufe ${b.maxPlanetLevel}. Richte sie ein, indem du beim Ziehen die LEERTASTE hältst, oder über das Radialmenü: Drück <b>Wiederholen</b>, dann wird der Senden-Knopf des Rads zu <b>Setzen</b>. Zieh am Ring, um die Schwelle anzupeilen, und drück dann Setzen, um sie zu übernehmen, auch die Schwelle, mit der das Rad startet.</p>
<p>Auf eine Sonne gerichtet werden die Sonden bei der Ankunft zu Supersonden wie bei jedem anderen Versand. Über eine Galaxiengrenze zahlt die Weiterleitung bei jedem Feuern den Zoll, was ihre Untergrenze direkt nachdem die Grenze öffnet auf bis zu <b>${b.thresholdMinFirstDayOpen}</b> hebt.</p>
<p>Ein <a href="/de/wiki/meteorites">Meteorit</a> kann kein Automatikziel sein, weil er innerhalb der Stunde verfällt.</p>
<p>Eine <a href="/de/wiki/bases">Basis</a> ist ein gültiges Weiterleitungsziel, auch die eines Verbündeten; so hältst du sie versorgt.</p>
<p>Eine Automatik auszuschalten fragt zuerst nach einer Bestätigung, ob über den <b>Wiederholen</b>-Knopf des Rads an einem Ziel, das schon eine hat, oder über <b>AutoAus</b> in der Auswahlleiste.</p>
<h2>Sonnenautomatik</h2>
<p>Eine Sonne leitet ihre Garnison weiter, sobald sie eine Schwelle deiner Wahl erreicht, an eine andere Sonne oder an ein Schwarzes Loch. Auf eine Sonne gerichtet reicht das Rad von <b>${b.sunRelayThresholdMin} bis ${b.thresholdMax} Supersonden</b>. Am unteren Ende leitet die Sonne weiter, sobald sie überhaupt welche hat; so hältst du Nachschub in Richtung Front in Bewegung. Weiter oben sammelt sie die Garnison und schickt sie auf einmal los. Auf ein Schwarzes Loch gerichtet beginnt das Rad stattdessen bei ${b.thresholdMin}, weil Supersonden bei der Ankunft zu Megasonden werden.</p>
<p>Hältst du beim Ziehen von einer Sonne auf eine andere Sonne die LEERTASTE, setzt du sie auf die niedrigste Schwelle, die möglich ist. Über <b>Wiederholen</b> und <b>Setzen</b> am Rad wählst du eine höhere.</p>
<p>Eine Weiterleitung kann nicht schneller als <b>${b.automationMinFireIntervalSeconds} Sekunden</b> nach dem letzten Feuern erneut feuern. Eine Weiterleitung zu löschen und neu zu setzen setzt die Wartezeit nicht zurück: Eine, die vor weniger als dieser Zeit gefeuert hat, wartet den Rest trotzdem ab.</p>
<h2>Basisautomatik</h2>
<p>Jede versorgte Basis kann ihre Garnison an eine deiner Basen oder die eines Clan-Verbündeten weiterleiten, sobald sie eine Schwelle deiner Wahl erreicht. Dafür braucht es keine Werft. Zieh von der Basis auf die Zielbasis und drücke am Senderad <b>Wiederholen</b>, dann <b>Setzen</b>. Express gilt für diese Schwärme, und die Weiterleitung wird gelöscht, wenn die Basis erobert oder verschenkt wird. Eine Basis-Weiterleitung lässt sich nicht auf eine Sonne oder ein Schwarzes Loch richten.</p>
<h2>Upgrade-Automatik</h2>
<p>Ein Planet wertet sich selbst auf, sobald er genug Sonden hat, dein Reich wächst also weiter, während du weg bist. Auf einem Meteoriten lässt sie sich nicht setzen, der nie aufgewertet werden kann. Ein Planet mit Auto lässt sich mit gehaltenem <b>C</b> in einem Zug auf die nächste Stufe auffüllen, das Upgrade feuert dann bei der Ankunft, statt zu warten, bis der Planet den Rest selbst produziert.</p>
<p>Der Verteidigungsversand (<b>G</b>) schickt nichts an einen Planeten mit Auto-Aufwertung oder mit einem Relais von ihm weg, weil beides die Sonden verbraucht, bevor sie verteidigen können. Schalte es vorher aus.</p>
<p>Auto-Aufwertung schaltet sich selbst ab, sobald ein Planet Stufe ${b.maxPlanetLevel} erreicht: Es gibt nichts mehr zu kaufen.</p>
<p>Eine Automatik wird gelöscht, wenn ein Körper erobert wird. Der neue Besitzer legt seine eigene fest.</p>
<p>Eine Weiterleitung auf einen Körper eines Paktpartners wird entfernt, wenn sie das nächste Mal auslösen würde (siehe <a href="/de/wiki/clans">Clans</a>). Auf einen Körper eines Paktpartners lässt sich keine Weiterleitung einrichten.</p>
<p>Ein Moderator kann alle Automatisierungen eines Spielers zurücksetzen (siehe <a href="/de/wiki/moderation">Moderation</a>).</p>
<h2>Forschungswarteschlange</h2>
<p>Bei gemieteter <a href="/de/wiki/command-center">Kommandozentrale</a> lassen sich auch Technologiestufen automatisieren: Eine Warteschlange mit bis zu <b>${b.researchQueueMax}</b> Stufen wird auf dem Server der Reihe nach gekauft, ob das Spiel offen ist oder nicht. Siehe <a href="/de/wiki/energy-and-tech">Energie und Technologiebaum</a>.</p>
<h2>Aktionsschübe werden gebremst</h2>
<p>Der Server begrenzt, wie viele Aktionen ein Konto kurz hintereinander abfeuern darf. Normales Spielen erreicht die Grenze nie, gescriptete Zugriffe schon. Wer sie auslöst, dessen Aktionen werden ein paar Sekunden abgewiesen, mit einem Countdown unten auf der Karte. Ist das Kontingent für zurückgehaltene Sendungen aufgebraucht, pausieren alle Aktionen auf einer eigenen Stufenfolge: ${b.heldSendLockout1Secs} Sekunden, ${b.heldSendLockout2Minutes} Minuten, ${b.heldSendLockout3Hours} Stunde, danach ${b.heldSendLockout4Hours} Stunden für jede weitere. Passiert das ${b.heldSendReportTrips}-mal innerhalb von ${b.heldSendDecayHours} Stunden, wird das Konto automatisch den Moderatoren gemeldet und muss die Browser-Prüfung erneut bestehen.</p>
<p>Eine Gruppe auszuwählen und darauf zu handeln zählt als eine Aktion, nicht als eine pro Körper, hundert Planeten im Auswahlmodus zu wählen kostet also so viel wie ein einzelner Klick. Automatiken kosten überhaupt nichts.</p>
<h2>Browser-Prüfung</h2>
<p>Für ein neues Konto und für Aktionen im Spiel muss kürzlich geprüft worden sein, dass ein echter Browser dahintersteckt. Die Prüfung läuft im Hintergrund, und normalerweise siehst du sie nie.</p>
<p>Gelegentlich verlangt sie einen Klick. Dann erscheint ein Feld in der Mitte des Bildschirms; bestätige es, und das Spiel geht dort weiter, wo es war.</p>
<p>Automatiken und Produktion werden nie geprüft. Sie laufen auf dem Server, ein Planet wertet sich also weiter selbst auf und eine Weiterleitung feuert weiter, während du weg bist, ganz egal wie lange deine letzte Prüfung zurückliegt.</p>
<p>Wenn ein Skript-Blocker die Prüfung nicht durchlässt, werden deine Aktionen abgelehnt. Erlaube challenges.cloudflare.com und lade die Seite neu.</p>`,
      related: ["planets", "strategy", "controls", "meteorites"],
    },
    {
      page: "controls",
      slug: "controls",
      nav: "Steuerung",
      title: "Steuerung, Tastenkürzel und Touch" + SUFFIX,
      description:
        "Steuerung von Swarm MMO: ziehen zum Senden, 1-9 halten für Schnellsenden, C für genau genug Sonden, G zum Verteidigen, B für den Auswahlmodus, Touch-Gesten.",
      heading: "Steuerung & Kürzel",
      body: `
<p>Drück <b>?</b> ausserhalb eines Textfelds für dieselbe Liste im Spiel, betitelt <b>Tastatur und Maus</b>; sie ist auch der Reiter Tastatur im Panel <b>Hilfe</b> im Spiel. Der Tipp verlinkt ebenfalls dorthin.</p>
<h2>Navigation und Hilfe</h2>
<p>Eine Ressourcenleiste oben links zeigt deine Credits, die Sonden auf all deinen Planeten mit den <b>+N/Min</b>, die sie bauen, und die Planeten, die du besitzt. Die Navigation hat fünf Einträge: <b>Reich</b> (Fokus, dazu Kommandozentrale und Technologie, sobald das Tutorial erledigt ist), <b>Verlauf</b>, <b>Sozial</b> (Chat, dazu Clan, sobald das Tutorial erledigt ist), <b>Rangliste</b> und <b>Hilfe</b>. Konto, und nach dem Tutorial Anpassen, liegen hinter deinem Avatar. Ein Panel zeigt die übrigen Mitglieder seiner Gruppe als Reiter oben.</p>
<p>Auf einem hochgehaltenen Handy stehen Ressourcen und nächstes Ziel oben, und die Navigation ist eine Leiste am unteren Rand; Panels öffnen sich als Blatt von unten. Wird es am Griff oder an der Kopfzeile nach oben gezogen, nimmt es die volle Höhe ein; nach unten gezogen kehrt es zur normalen Höhe zurück, und weiter nach unten schliesst es sich. Ein Tippen auf den Griff schaltet die volle Höhe um. Auf einem Handy im Querformat ist die Navigation eine Schiene am rechten Rand. Auf einem Tablet oder Desktop sitzt alles in einer Reihe oben, und Panels öffnen sich in einer Spalte rechts.</p>
<p><b>Hilfe</b> öffnet ein Panel im Spiel mit den Reitern Grundlagen, Touch und Tastatur, einem Knopf <b>Rundgang wiederholen</b> und einem Link <b>Ganze Anleitung</b>, der dieses Wiki öffnet.</p>
<h2>Maus und Tastatur</h2>
<table>
<thead><tr><th>Eingabe</th><th>Aktion</th></tr></thead>
<tbody>
<tr><td>Planet ziehen</td><td>Loslassen auf einem Ziel öffnet das <a href="/de/wiki/attacking">Senderad</a> darauf. Es wird nichts gesendet, bis du Senden oder Enter drückst</td></tr>
<tr><td>Senderad</td><td>Ziehen am Ring richtet nur aus; das Rad öffnet auf der Menge, die das Ziel einnimmt, und rastet bei 25%, 50%, 75%, 100% ein, und von einem einzelnen Planeten bei der Menge, die <a href="/de/wiki/attacking">das Ziel einnimmt</a>, oder bei einem eigenen Planeten bei der Menge für dessen nächste Stufe. Loslassen ausserhalb des Rings setzt die Ausrichtung zurück</td></tr>
<tr><td>Planet &rarr; Sonne ziehen</td><td>Sonne angreifen (${b.superProbeCost} Sonden = 1 Supersonde)</td></tr>
<tr><td>Planet &rarr; leere Zelle ziehen</td><td><a href="/de/wiki/bases">Basis</a> errichten</td></tr>
<tr><td>Basis mit Werft auf Sonne oder Schwarzes Loch ziehen</td><td>Öffnet das Senderad, wie von einer Sonne aus</td></tr>
<tr><td>Basis auf befreundete Basis ziehen</td><td>Öffnet das Senderad; sein <b>Wiederholen</b>-Knopf setzt eine Basis-Weiterleitung. Braucht keine Werft</td></tr>
<tr><td>Basis wählen, Sonne, Schwarzes Loch oder befreundete Basis anklicken</td><td>Öffnet das Senderad ohne Ziehen</td></tr>
<tr><td>Im Technik-Panel ziehen</td><td>Verschiebt den <a href="/de/wiki/energy-and-tech">Technologiebaum</a></td></tr>
<tr><td>Im Technik-Panel Strg + Scrollen oder die Zoom-Knöpfe</td><td>Zoomt den Technologiebaum; <b>Einpassen</b> zeigt ihn ganz</td></tr>
<tr><td>1-9 halten + ziehen</td><td>Schnellsenden 10%-90%</td></tr>
<tr><td>0 halten + ziehen</td><td>Schnellsenden 100%</td></tr>
<tr><td>C halten + ziehen</td><td>Genau so viel schicken, wie <a href="/de/wiki/attacking">das Ziel einnimmt</a>, oder bei einem eigenen Planeten genau so viel wie für dessen nächste Stufe, ohne das Rad zu öffnen</td></tr>
<tr><td>G halten + ziehen</td><td>Auf einen eigenen Planeten unter Angriff: genau so viel schicken, dass er gegen alle anfliegenden feindlichen Schwärme hält, ohne das Rad zu öffnen</td></tr>
<tr><td>LEERTASTE halten + ziehen</td><td>Angriffsautomatik setzen</td></tr>
<tr><td>Am Senderad: 1-9, 0</td><td>10%-90% schicken, oder alles</td></tr>
<tr><td>Am Senderad: C</td><td>Genau so viel schicken, wie <a href="/de/wiki/attacking">das Ziel einnimmt</a>, oder bei einem eigenen Planeten genau so viel wie für dessen nächste Stufe</td></tr>
<tr><td>Am Senderad: G</td><td>Genau so viel schicken, dass dein eigener Planet gegen die anfliegenden Schwärme hält</td></tr>
<tr><td>Am Senderad: Enter</td><td>Die eingestellte Menge schicken</td></tr>
<tr><td>Am Senderad: Senden-Knopf</td><td>Die angepeilte Menge starten</td></tr>
<tr><td>Am Senderad: Wiederholen-Knopf</td><td>Das Rad auf Angriffsautomatik umschalten; sein Senden-Knopf wird zu <b>Setzen</b></td></tr>
<tr><td>Am Senderad: Abbrechen-Knopf</td><td>Das Rad schliessen, ohne zu senden</td></tr>
<tr><td>Am Senderad: Setzen-Knopf</td><td>Die angepeilte Schwelle als Automatik übernehmen, auch die Schwelle, mit der das Rad geöffnet hat</td></tr>
<tr><td>Am Senderad: Pfeiltasten</td><td>Verschiebt die Ausrichtung um 1% (ein grösserer Schritt, während eine Automatikschwelle gesetzt wird)</td></tr>
<tr><td>Am Senderad: Bild auf / Bild ab</td><td>Verschiebt die Ausrichtung um 10%</td></tr>
<tr><td>Am Senderad: Pos1 / Ende</td><td>Verschiebt die Ausrichtung auf 0% oder 100%</td></tr>
<tr><td>Am Senderad: Sprung über</td><td>Beim Start von einem eigenen <a href="/de/wiki/bases">Warptor</a> die Auswahl, über welches versorgte befreundete Tor der Schwarm springt; sie beginnt beim Tor, das dem Ziel am nächsten liegt</td></tr>
<tr><td>Eigenen Planeten anklicken</td><td>Planetenmenü (Aufwerten / Auto-Aufwertung / Emote / Name / Wählen), oder das Ziel einer Gruppensendung, wenn eine Auswahl aktiv ist</td></tr>
<tr><td>Eigene Basis anklicken</td><td>Basismenü (Bauen / Aufwerten / Emote / Name / Wählen / Aufgeben)</td></tr>
<tr><td>Fremden Körper anklicken, als Clanmitglied</td><td>Kleines Rad mit <b>Markieren</b> und <b>Eigentümer</b>. <b>Eigentümer</b> öffnet die Spielerkarte des Besitzers</td></tr>
<tr><td>Markieren (im Rad eines Körpers)</td><td>Öffnet die Markierungsauswahl: <b>Angriff</b>, <b>Verteidigung</b> oder <b>Versorgung</b>, und <b>Entfernen</b>, wo eine eigene Markierung steht (ein Anführer kann jede Markierung des Clans entfernen)</td></tr>
<tr><td>Wählen im Menü</td><td>Planet, Sonne oder Schwarzes Loch zur Auswahl hinzufügen</td></tr>
<tr><td>Linien-Knopf</td><td>Schaltet weiter: Linien (alle), Schwärme (Automatik-Linien ausgeblendet) und Aus (gar keine Linien)</td></tr>
<tr><td>Knopf Auswahl, oder B</td><td>Auswahlmodus: über deine Planeten ziehen, um sie zu wählen. Beide schalten ihn ein und aus; der Schalter <b>Zur Auswahl hinzufügen</b> auf der Leiste behält die aktuelle Auswahl</td></tr>
<tr><td>Shift + Rahmen ziehen</td><td>Rahmen zur Auswahl hinzufügen statt sie zu ersetzen</td></tr>
<tr><td>Strg / Cmd + ziehen</td><td>Auswählen, ohne den Modus einzuschalten</td></tr>
<tr><td>Sonne ziehen</td><td>Sonnenschwarm starten</td></tr>
<tr><td>Sonne &rarr; Schwarzes Loch ziehen</td><td>Schwarzes Loch angreifen (${b.megaProbeCost} Supersonden = 1 Megasonde)</td></tr>
<tr><td>Eigene Sonne anklicken</td><td>Sonnenmenü (Emote / Name / Wählen), oder das Ziel einer Gruppensendung, wenn eine Auswahl aktiv ist</td></tr>
<tr><td>Eigenes Schwarzes Loch anklicken</td><td>Menü des Schwarzen Lochs (Wählen, Emote, Name, oder Kollaps bei ${b.collapseThreshold} Megasonden mit ${b.collapseSunControlPct}% der Sonnen der Galaxie in deiner oder eines Verbündeten Hand)</td></tr>
<tr><td>Schwarzes Loch eines anderen Spielers anklicken</td><td>Zeigt die Kollaps-Bedingungen; nur der Besitzer kann kollabieren lassen</td></tr>
<tr><td>Eigenen Meteoriten anklicken</td><td>Emote-Rad</td></tr>
<tr><td>Escape</td><td>Das oberste offene Element schliessen (Dialog, Panel oder Menü); danach die Auswahl leeren; danach den Auswahlmodus ausschalten; danach den Kartencursor-Modus ausschalten</td></tr>
<tr><td>Doppelklick auf leeren Raum</td><td>Auswahl leeren</td></tr>
<tr><td>WASD, oder die Pfeiltasten ausserhalb des Kartencursor-Modus</td><td>Kamera schwenken</td></tr>
<tr><td>Scrollen / + / -</td><td>Hinein- / Hinauszoomen</td></tr>
<tr><td>Leeren Raum ziehen</td><td>Kamera schwenken</td></tr>
<tr><td>Bildschirmrand</td><td>Schwenken, während ein Schwarm gezogen wird</td></tr>
<tr><td>Schaltfläche Fokus</td><td>Öffnet das <a href="/de/wiki/strategy">Fokus-Panel</a>: Schnellsprung zu deinem grössten Besitz, oder blättere zu jedem deiner Planeten, Sonnen, Schwarzen Löcher, Basen, Meteoriten und Sondenbewegungen im Flug</td></tr>
<tr><td>F (ausserhalb eines Textfelds)</td><td>Öffnet oder schliesst das <a href="/de/wiki/strategy">Fokus-Panel</a></td></tr>
<tr><td>Aufnahme-Knopf oder V (ausserhalb eines Textfelds)</td><td>Öffnet das Aufnahme-Panel</td></tr>
</tbody>
</table>

<p>Grosse Zahlen auf der Karte und in den Listen des <a href="/de/wiki/strategy">Fokus-Panels</a> und der <a href="/de/wiki/command-center">Kommandozentrale</a> werden abgekürzt, etwa 3,1 Mio. oder 5 Mrd. Kleinere Zahlen erscheinen ausgeschrieben, ebenso in den Menüs, die ein Klick auf einen Körper öffnet, das Senderad eingeschlossen.</p>
<h2>Touch</h2>
<p>Jede Aktion ist mit dem Finger erreichbar. Die Modifikatortasten nicht, also trägt das
Senderad, was sie tun: von deinem Planeten auf das Ziel ziehen und loslassen, dann öffnet sich
das Rad über dem Ziel, schon auf die Menge eingestellt, die es einnimmt, mit den Knöpfen <b>Abbrechen</b>, <b>Wiederholen</b> und <b>Senden</b>. Ziehen am Ring richtet nur aus; drück
<b>Senden</b>, um zu starten. Auf dem Handy sitzt die Leiste mit dem Ergebnis am unteren Bildschirmrand. Ein Zug, der auf einem Planeten beginnt, der nicht dir gehört, zeigt vor deinem ersten Versand "Gesendet wird von einem deiner Planeten".</p>
<table>
<thead><tr><th>Geste</th><th>Aktion</th></tr></thead>
<tbody>
<tr><td>Körper antippen</td><td>Eigener: dessen Menü. Fremder: die Spielerkarte des Besitzers, bei einem Clanmitglied ein Rad mit <b>Markieren</b> und <b>Eigentümer</b></td></tr>
<tr><td>Einen eigenen Körper antippen, bei aktiver Auswahl derselben Art</td><td>Nimmt ihn in die Auswahl auf, oder entfernt ihn, wenn er schon drin ist (was Strg-Klick mit der Maus tut)</td></tr>
<tr><td>Irgendetwas anderes antippen, bei aktiver Auswahl</td><td>Schickt die Auswahl dorthin</td></tr>
<tr><td>Eigenen Planeten oder eigene Sonne antippen, zu weit herausgezoomt, um von dort zu starten</td><td>Zoomt darauf hinein, damit du starten kannst (ein Mausklick tut dasselbe)</td></tr>
<tr><td>Einen Finger etwa eine halbe Sekunde auf einem Körper halten</td><td>Öffnet dessen Menü, wenn er dir gehört, sonst die Spielerkarte des Besitzers, auch bei aktiver Auswahl. Das Menü des eigenen Planeten oder der eigenen Sonne hat dann einen Knopf <b>Verstärken</b>, der die Auswahl dorthin schickt</td></tr>
<tr><td>Vom eigenen Planeten, von der eigenen Sonne oder einer eigenen Basis ziehen</td><td>Schwarm starten; auf dem Ziel loslassen öffnet das Senderad, oder beim Ziehen von einem Planeten auf einer leeren Zelle loslassen, um eine <a href="/de/wiki/bases">Basis</a> zu errichten. Braucht genug Zoom; herausgezoomt schwenkt derselbe Zug stattdessen die Karte, mit einem Hinweis, näher heranzuzoomen</td></tr>
<tr><td>Eigenen Planeten antippen, <b>Senden</b> wählen, dann ein Ziel antippen</td><td>Sendet von diesem Planeten, ohne zu ziehen. Das Ziel kann ein gegnerischer oder neutraler Planet, eine Sonne oder ein weiterer eigener Planet sein; das Antippen öffnet das Senderad. Den Ausgangsplaneten erneut antippen oder auf leeren Raum doppeltippen bricht ab</td></tr>
<tr><td>Zug knapp neben einem Körper loslassen</td><td>Zählt als auf ihm losgelassen. Ein Zug, der klar auf leerem Raum losgelassen wird, bietet weiterhin an, eine <a href="/de/wiki/bases">Basis</a> zu errichten. Der Zug muss weiterhin auf deinem Planeten beginnen</td></tr>
<tr><td>Einen Zug abbrechen</td><td>Wieder auf dem Körper loslassen, von dem er gestartet ist; am Rad vom Ring wegziehen, oder <b>Abbrechen</b> drücken</td></tr>
<tr><td>Leeren Raum ziehen</td><td>Kamera schwenken</td></tr>
<tr><td>Doppeltippen auf leeren Raum</td><td>Auswahl leeren und ein ausstehendes <b>Senden</b> abbrechen</td></tr>
<tr><td>Zwei Finger spreizen</td><td>Zoomen, verankert zwischen den Fingern. Der danach verbleibende Finger schwenkt weiter. Körper sind leichter zu treffen, je weiter du herausgezoomt bist. Im Technik-Panel verschiebt Ziehen den <a href="/de/wiki/energy-and-tech">Technologiebaum</a> und Spreizen zoomt ihn</td></tr>
<tr><td>Von der eigenen Basis auf eine befreundete Basis ziehen</td><td>Öffnet das Senderad; <b>Wiederholen</b> setzt eine Basis-Weiterleitung</td></tr>
<tr><td>Marke <b>Nimmt es ein</b> / <b>Wertet es auf</b> am Rad</td><td>Richtet den Versand auf genau die Menge aus, die das Ziel einnimmt, oder bei einem eigenen Planeten genau so viel wie für dessen nächste Stufe (was C halten tut); drück <b>Senden</b>, um zu starten</td></tr>
<tr><td>Knopf <b>Wiederholen</b> am Rad</td><td>Schaltet das Rad auf Angriffsautomatik um; sein Senden-Knopf wird zu <b>Setzen</b> (was LEERTASTE halten tut). Ein ausgegrautes Wiederholen, am Rad oder als <b>AutoAus</b> in der Auswahlleiste, erklärt beim Antippen, warum es aus ist</td></tr>
<tr><td>Knopf Auswahl</td><td>Antippen schaltet den Auswahlmodus ein oder aus. Der Schalter <b>Zur Auswahl hinzufügen</b> auf seiner Leiste ist an der Tastatur die Aufgabe der Shift-Taste</td></tr>
</tbody>
</table>
<p>Beim Ziehen eines Starts wird die Anzeige über statt unter dem Finger gezeichnet, und die
Karte schwenkt, wenn der Zug an den Bildschirmrand kommt, ausser über den Kartenknöpfen. Auf Android markiert eine kurze Vibration den Start eines Zugs, ein gültiges
Absetzziel, das unter den Finger kommt, das Einrasten des Rads auf eine Marke, und einen Versand.</p>

<h2>Clips aufnehmen</h2>
<p>Der Knopf <b>Aufnahme</b> bei den Werkzeugknöpfen der Karte oder <b>V</b> ausserhalb eines Textfelds öffnet das Aufnahme-Panel. Dort wählst du den Bildausschnitt (Hochformat 9:16, Querformat 16:9 oder quadratisch), die Länge (15, 30 oder 60 Sekunden), einen Kameramodus und ob <b>Untertitel</b> an sind. <b>Aufnehmen</b> startet den Clip und schliesst das Panel. Während der Aufnahme ist alles ausserhalb des Bildausschnitts abgedunkelt, und ein Chip oben zeigt die vergangene Zeit und einen <b>Stopp</b>-Knopf. Der Clip endet von selbst nach der gewählten Länge, und das Panel öffnet sich wieder auf ihm.</p>
<p>Der Clip enthält die Karte samt ihren eigenen Markierungen wie Routen und Auswahlringen. Die Oberfläche des Spiels, auch der Chip, ist nicht dabei. Der Seitenname swarm-mmo.com steht in einer Ecke. Mit Untertiteln nennt eine Zeile, was die Kamera zeigt: die Sondenzahl eines Schwarms, dem sie folgt, oder «Schwarzes Loch», «Meteorit» oder «Neutrale Basis».</p>
<p>Kameramodi:</p>
<ul>
<li><b>Manuell</b>: Du bewegst die Kamera.</li>
<li><b>Regie</b>: Die Kamera wählt die Momente selbst. Sie fährt zu Angriffen kurz vor dem Einschlag, grössere zuerst und deine eigenen und die deines Clans vor denen anderer, zu Schwarzen Löchern, die eingenommen werden können oder instabil sind, zu Meteoriten und zu neutralen Basen. Sie kennt nur, was das Spiel schon geladen hat: was in der Nähe der Ansicht liegt, die Schwarzen Löcher, Meteoriten und Basen der ganzen Karte sowie Schwärme von dir oder auf dich. <b>Meine Seite</b> oder <b>Alle</b> und die Arten von Momenten lassen sich einstellen.</li>
<li><b>Auswahl</b>: bleibt auf dem ausgewählten Planeten oder der ausgewählten Sonne.</li>
<li><b>Nächster Start</b>: wartet auf deinen nächsten Schwarm und folgt ihm vom Start bis zur Landung.</li>
<li><b>Bald Landung</b>: listet die Angriffe im Flug mit Sondenzahl und Sekunden bis zur Landung; Antippen folgt einem davon.</li>
<li><b>Kamerafahrt</b>: Lege eine Start- und eine Endansicht fest, wähle 5, 10 oder 20 Sekunden und starte; die Kamera fährt sanft von der einen zur anderen.</li>
</ul>
<p>Jedes Verschieben, Zoomen oder Antippen der Karte gibt dir die Kamera aus jedem dieser Modi zurück. Während der Aufnahme gleitet die Kamera dorthin, wohin du sie bewegst, statt zu springen, und die Schnitte des Regisseurs ebenso.</p>
<p><b>Letzte Minute behalten</b> ist ein Schalter, der im Hintergrund aufnimmt. Der Knopf <b>Clip</b> am Chip speichert dann die letzten 30 bis 60 Sekunden des Gezeigten.</p>
<p>Der fertige Clip läuft im Panel mit <b>Teilen</b>, <b>Herunterladen</b> und <b>Verwerfen</b>. Teilen öffnet das Teilen-Menü des Geräts mit dem Clip und deinem Einladungslink, demselben wie im Skin-Panel. Wo der Browser keine Dateien teilen kann, lädt Teilen den Clip herunter und kopiert den Text mit dem Einladungslink in die Zwischenablage. Clips sind MP4, wo der Browser es unterstützt, sonst WebM. Sie entstehen auf deinem Gerät, und nichts wird hochgeladen. Manche Browser können kein Canvas aufnehmen; das Panel sagt dann, dass der Browser die Karte nicht aufnehmen kann.</p>

<h2>Panels</h2>
<p>Panels öffnen sich in einer Spalte rechts oder auf einem hochgehaltenen Handy als Blatt von unten, und ein weiteres Panel zu öffnen wechselt direkt dorthin. <b>Escape</b> schliesst das oberste Element: zuerst einen Dialog, dann ein Panel, dann ein offenes Menü; ist nichts offen, leert es die Auswahl, und ein erneutes Drücken schaltet danach den Auswahlmodus aus.</p>
<p>Der Eintrag <b>Bauen</b> im Menü deiner eigenen Basis öffnet das Bau-Panel. Es zeigt, wie viele Plätze von der Gesamtzahl der Basis belegt sind, den Unterhalt und die gezahlte Energie, dazu pro Linie eine Zeile mit ihren Schritten, was der aktuelle Schritt bewirkt und einen Knopf: <b>Bauen</b>, <b>Zu ... aufwerten</b> auf den nächsten Schritt oder <b>Vollständig</b>, wenn die Linie fertig ist. Ein ausgegrauter Knopf sagt, warum: Die Basis braucht mehr Plätze und welche Stufe dafür nötig ist, oder sie muss zuerst versorgt werden. Das Bauen wird einmal bestätigt, da es sich nicht rückgängig machen lässt.</p>
<h2>Chat und Ablehnungen</h2>
<p>Ein Klick auf den Namen eines Absenders im Chat öffnet dessen Spielerkarte. Eine Karte, die von der Rangliste, dem Clan-Panel oder dem Chat aus geöffnet wurde, kehrt beim Schliessen zu diesem Panel zurück. Verunglimpfungen und schwere Beleidigungen im globalen Chat und im Clan-Chat werden durch Sternchen ersetzt, gewöhnliches Fluchen nicht. Du kannst bis zu ${b.chatBurstMax} Nachrichten hintereinander senden, danach eine alle ${b.chatRegenSeconds} Sekunden; globaler Chat und Clan-Chat teilen sich dieselbe Grenze. Deine vorherige Nachricht innerhalb von ${b.chatDuplicateSeconds} Sekunden zu wiederholen, wird abgelehnt.</p>
<p>Im globalen Chat und im Clan-Chat gibt es einen Schalter <b>Nachrichten übersetzen</b>, standardmässig aus; er ist ein Übersetzungssymbol am Anfang des Nachrichtenfelds, links von der Stelle, an der du tippst. Ist er an, übersetzt dein Browser die Nachrichten anderer Spieler auf deinem Gerät in deine Oberflächensprache; an den Spielserver wird nichts gesendet. Jede übersetzte Nachricht nennt ihre Ausgangssprache, und <b>Original zeigen</b> schaltet diese Nachricht zurück. Deine eigenen Nachrichten und Nachrichten, deren Sprache der Browser nicht sicher erkennt, bleiben unverändert. Der Schalter erscheint nur in Browsern mit eingebauter Übersetzung, derzeit Chrome und Edge am Desktop. Sobald zum ersten Mal eine Sprache vorkommt, erscheint über den Nachrichten ein Knopf <b>Herunterladen</b>, der die Sprachen nennt. Ein Klick lädt sie, und danach werden diese Nachrichten übersetzt.</p>
<p>Lehnt der Server etwas ab, das du versucht hast, etwa eine Clan-Einladung an jemanden, der schon eingeladen ist, einen Kauf oder eine Nachricht, erscheint unten am Bildschirmrand eine Meldung. Eine abgelehnte Chat-Nachricht landet wieder im Eingabefeld.</p>
<h2>Als App installieren</h2>
<p>Das Download-Symbol in der Navigation installiert SWARM auf jedem Gerät, das dies
unterstützt, und öffnet es danach im Vollbild ohne Adressleiste des Browsers. Auf dem Handy
bietet ein Popup dasselbe bei jedem Laden an; <b>Schliessen</b> blendet es für dieses Laden aus,
und <b>Nicht mehr zeigen</b> schaltet es endgültig ab. Während des Tutorials wartet das Popup, bis das Tutorial beendet ist. Unter iOS, wo es keine Installation per
Antippen gibt, erklären sowohl das Symbol als auch das Popup stattdessen, wie man SWARM über das
Teilen-Menü zum Startbildschirm hinzufügt.</p>

<h2>Farbsehen</h2>
<p>Das <b>Konto</b>-Panel hat eine Einstellung <b>Farbsehen</b>, mit einer Palette für Rot-Grün- oder Blau-Gelb-Farbenblindheit und einem Modus mit hohem Kontrast. Sie erfasst die Beziehungsfarben der Karte, die Spielerfarben, die Warnfarbe für Meteoriten, verlassene Basen und Meteoriten-Timer, das Grau der neutralen Körper sowie die Gut- und Schlecht-Farben in Panels und Logs; in den Farbenblind-Modi werden Logs nur noch nach schlecht, gut oder eingehend eingefärbt, nicht mehr nach Körperart.</p>
<h2>Barrierefreiheit</h2>
<p>Das Spiel lässt sich vollständig über die Tastatur bedienen und funktioniert mit einem Bildschirmleser; <a href="/de/wiki/accessibility">Barrierefreiheit</a> führt durch einen ersten Zug. Das <a href="/de/wiki/strategy">Fokus-Panel</a> ist ein Einstieg. Drück <b>F</b> ausserhalb eines Textfelds, um es zu öffnen oder zu schliessen. Tab erreicht zuerst einen Link <b>Zum Fokus-Panel springen</b>, sodass du nicht durch die ganze Karte tabben musst, um dorthin zu gelangen.</p>
<p>Jeder Körper in der Liste des Panels hat drei Schaltflächen: <b>Aktionen</b> öffnet sein Menü, denselben Ring, den ein Antippen auf der Karte öffnet (Aufwerten, Auto-Upgrade, Geben, Umbenennen, Wählen und so weiter); <b>Ziele</b> listet die Körper, an die er senden kann, am nächsten zuerst, jeweils mit Besitzer, Stufe, Garnison und Distanz, sowie wie viele Sonden ihn einnehmen oder aufwerten; und <b>Wählen</b> nimmt ihn in die Auswahl auf. Jedes Ziel hat eine eigene Schaltfläche <b>Senden…</b>, die das <a href="/de/wiki/attacking">Senderad</a> darauf öffnet; bei aktiver Auswahl schickt <b>Senden…</b> stattdessen die ganze Auswahl dorthin. Die Zielliste erfasst nur, was auf der Karte in der Nähe der Quelle bereits geladen ist; sie zu öffnen verschiebt die Kamera dorthin, und die Liste füllt sich, während der Bereich lädt.</p>
<p>Das Senderad und die Radialmenüs lassen sich beide über die Tastatur bedienen. Am Rad verschieben die Pfeiltasten die Ausrichtung um 1% (ein grösserer Schritt, während eine Automatikschwelle gesetzt wird), Bild auf und Bild ab um 10%, Pos1 und Ende springen an die Enden, Tab erreicht <b>Abbrechen</b>, <b>Wiederholen</b> und <b>Senden</b>, und Enter schickt die eingestellte Menge; Ziffern und C senden weiterhin sofort. Ein Bildschirmleser liest es als Regler vor, mit dem Prozentsatz, wie viele Sonden er schickt und wie viele ankommen, sowie der Flugzeit. In einem Radialmenü bewegen die Pfeiltasten zwischen den Schaltflächen, Enter drückt die fokussierte, und Escape schliesst es; Kosten oder Voraussetzung einer Schaltfläche werden dabei mit vorgelesen.</p>
<p>Dialoge und Panels werden beim Öffnen angesagt, und der Tastaturfokus kehrt beim Schliessen dorthin zurück, wo er war. Ablehnungen, ein Verbindungsabbruch und die Bremse für Aktionsschübe werden vorgelesen, ebenso neue Chat-Nachrichten und neue Einträge im <a href="/de/wiki/notifications">Ereignisse</a>-Panel: Angriffe, Einnahmen, Verluste, eingehende Schwärme und Clan-Ereignisse. Das <b>Konto</b>-Panel hat einen Schalter, <b>Spielereignisse für Bildschirmleser vorlesen</b>, standardmässig an.</p>
<h2>Tastatur und Bildschirmleser</h2>
<p>Der Kartencursor-Modus steuert die Karte selbst über die Tastatur, wobei jeder Körper vorgelesen wird, sobald der Cursor ihn erreicht. Schalte ihn mit <b>M</b> ausserhalb eines Textfelds, mit der Schaltfläche <b>Cursor</b> in den Kartensteuerungen unten rechts, oder durch Tab zur Karte ein oder aus; der Browser merkt sich, ob er an ist. Im Modus springen die Pfeiltasten von Körper zu Körper statt die Kamera zu bewegen; WASD schwenkt weiterhin die Kamera. Jeder Schritt wird vorgelesen, mit Richtung, Distanz und dem Körper, und zusätzlich als Bildunterschrift unten auf der Karte angezeigt. Der Cursor selbst ist ein weisser, pulsierender Ring um den Körper. Ein Klick auf einen Körper bei eingeschaltetem Modus setzt den Cursor dorthin.</p>
<table>
<thead><tr><th>Taste</th><th>Aktion</th></tr></thead>
<tbody>
<tr><td>M (ausserhalb eines Textfelds), die Schaltfläche Cursor, oder Tab zur Karte</td><td>Schaltet den Kartencursor-Modus ein oder aus</td></tr>
<tr><td>Pfeiltasten</td><td>Springt zum nächsten Körper in dieser Richtung und liest ihn vor, mit Richtung und Distanz; bei aktiver Auswahl auch, wie lange die Reise dauert, oder dass das Ziel ausser Reichweite ist. Ist dort noch nichts geladen, wird das gesagt und die Ansicht in diese Richtung verschoben, damit der nächste Druck findet, was dort lädt</td></tr>
<tr><td>Shift + Pfeiltasten</td><td>Springt nur zu Körpern mit derselben Beziehung zum Besitzer wie der aktuelle: eigene, verbündete, feindliche oder neutrale</td></tr>
<tr><td>Bild auf / Bild ab</td><td>Springt durch die eigenen Körper</td></tr>
<tr><td>Pos1</td><td>Springt zum stärksten eigenen Körper</td></tr>
<tr><td>R</td><td>Liest vor, was im Umkreis von 60 Rastereinheiten liegt, nach Himmelsrichtung und nach Besitzer, mit dem nächsten in jeder Richtung</td></tr>
<tr><td>L</td><td>Liest, wo der Cursor sich befindet: seine Galaxie und Position darin, oder im freien Raum den nächsten Galaxienrand, und den nächsten eigenen Körper</td></tr>
<tr><td>I</td><td>Liest ankommende feindliche Schwärme vor, am eigenen Körper unter dem Cursor oder sonst an jedem eigenen Körper, den nächsten zuerst</td></tr>
<tr><td>Leertaste</td><td>Fügt den Körper unter dem Cursor der Auswahl hinzu, oder entfernt ihn</td></tr>
<tr><td>Enter</td><td>Bei aktiver Auswahl schickt sie zum Körper hier und öffnet das Senderad; ohne Auswahl öffnet es das Menü des Körpers (eigener) oder die Spielerkarte des Besitzers</td></tr>
</tbody>
</table>`,
      related: ["strategy", "automation", "getting-started", "notifications"],
    },
    {
      page: "accessibility",
      slug: "accessibility",
      nav: "Barrierefreiheit",
      title: "Mit dem Bildschirmleser spielen" + SUFFIX,
      description:
        "So spielst du Swarm MMO per Tastatur mit einem Bildschirmleser: der Kartencursor, Sonden senden, aufwerten und Angriffe hören, während sie passieren.",
      heading: "Barrierefreiheit",
      lead: "So spielst du per Tastatur mit einem Bildschirmleser.",
      body: `
<h2>Das Spiel in Kürze</h2>
<p>Die Karte ist eine Galaxie aus Körpern: Planeten, Sonnen, Basen, Meteoriten und ein Schwarzes Loch im Zentrum jeder Galaxie. Du startest mit einem Heimatplaneten. Jeder Planet in deinem Besitz produziert mit der Zeit Sonden. Schickst du Sonden auf einen anderen Körper, greifst du ihn an, und kommen genug an, nimmst du ihn ein. Andere Spieler tun um dich herum dasselbe. Das langfristige Ziel ist, jede Sonne einer Galaxie einzunehmen und danach ihr Schwarzes Loch (siehe <a href="/de/wiki/getting-started">Einstieg</a>).</p>
<h2>Den Kartencursor einschalten</h2>
<p>Drück <b>M</b> irgendwo ausserhalb eines Textfelds. Du hörst "Kartencursor an", gefolgt vom Körper, der der Mitte der Ansicht am nächsten liegt. Mit <b>M</b> schaltest du ihn wieder aus. Das Spiel merkt sich die Einstellung für das nächste Mal.</p>
<p>Solange der Cursor an ist, springen die Pfeiltasten von Körper zu Körper, statt die Karte zu verschieben.</p>
<h2>Dein erster Zug</h2>
<ol>
<li>Drück <b>Pos1</b>. Der Cursor springt zu deinem stärksten Planeten; am Anfang ist das dein Heimatplanet.</li>
<li>Drück <b>R</b>, um zu hören, was um dich herum liegt, nach Himmelsrichtung sortiert: wie viele der Körper dir gehören, verbündet, feindlich oder neutral sind, und wie weit der nächste entfernt ist.</li>
<li>Drück die <b>Leertaste</b>, um deinen Heimatplaneten auszuwählen. Du hörst "1 ausgewählt".</li>
<li>Geh mit den Pfeiltasten zu einem <b>neutralen Planeten</b>. Weil dein Planet ausgewählt ist, endet jede Ansage jetzt damit, wie lange die Reise dauern würde, oder sagt, dass das Ziel ausser Reichweite ist.</li>
<li>Drück <b>Enter</b> auf dem Ziel. Das <a href="/de/wiki/attacking">Senderad</a> öffnet sich. Die Pfeiltasten ändern die Menge um 1%, Bild auf und Bild ab um 10%. Enter sendet diese Menge. Kürzel: <b>0</b> sendet alles, und <b>C</b> sendet genau so viel, dass das Ziel eingenommen wird.</li>
<li>Drück <b>Escape</b>, um die Auswahl zu leeren, wenn du fertig bist.</li>
</ol>
<h2>Sich zurechtfinden</h2>
<table>
<thead><tr><th>Taste</th><th>Aktion</th></tr></thead>
<tbody>
<tr><td>Pfeiltasten</td><td>Gehen zum nächsten Körper in dieser Richtung. Jeder Schritt nennt die Richtung, die Distanz in Rasterzellen und den Körper: Besitzer, Art, Name, Stufe und Garnison. Zum Beispiel: "Nordosten, 14 Zellen: Planet (feindlich) Vega, Stufe 12", gefolgt von seiner Garnison und seinem Besitzer</td></tr>
<tr><td>Shift + Pfeiltasten</td><td>Gehen nur zu Körpern mit derselben Beziehung zum Besitzer wie der aktuelle. Zum Beispiel von einem feindlichen Planeten zum nächsten feindlichen Körper</td></tr>
<tr><td>Bild auf / Bild ab</td><td>Gehen nacheinander durch die eigenen Körper</td></tr>
<tr><td>Pos1</td><td>Zurück zum stärksten eigenen Körper</td></tr>
<tr><td>L</td><td>Wo du bist: in welcher Galaxie, wie weit von ihrem Zentrum und in welcher Richtung, wie weit vom Rand, und wo dein nächster eigener Körper liegt</td></tr>
</tbody>
</table>
<p>Liegt in einer Richtung nichts in der Nähe, hörst du "Im ... ist noch nichts geladen", und die Ansicht verschiebt sich dorthin. Drück dieselbe Pfeiltaste einen Moment später noch einmal, um zu finden, was dort erschienen ist.</p>
<h2>Aufwerten und andere Aktionen</h2>
<p>Leere zuerst eine bestehende Auswahl. Geh dann zu einem deiner eigenen Körper und drück <b>Enter</b>, um sein Menü zu öffnen. Die Pfeiltasten wechseln zwischen den Schaltflächen, etwa Aufwerten (die Kosten werden mit vorgelesen), Auto-Upgrade, Geben und Umbenennen. <b>Enter</b> drückt die Schaltfläche, <b>Escape</b> schliesst das Menü. Was ein Upgrade bewirkt, steht unter <a href="/de/wiki/planets">Planeten</a>.</p>
<h2>Auf dem Laufenden bleiben</h2>
<ul>
<li><b>I</b> listet feindliche Schwärme auf, die zu dir unterwegs sind, den frühesten zuerst, mit der Richtung, aus der sie kommen, und wie lange bis zur Ankunft.</li>
<li>Angriffe, Einnahmen, Verluste und eingehende Schwärme werden vorgelesen, während sie passieren. Im <b>Konto</b>-Panel kannst du das ausschalten.</li>
<li>Wechselt der Körper unter dem Cursor den Besitzer, hörst du "Besitzer gewechselt".</li>
</ul>
<h2>Andere Zugänge</h2>
<ul>
<li><b>F</b> öffnet das Fokus-Panel, das deine Körper auflistet und was jeder von ihnen angreifen kann. Es ist nützlich, wenn du Listen statt eines Gangs über die Karte willst.</li>
<li><b>?</b> öffnet die Liste aller Tasten. Die vollständigen Tabellen stehen unter <a href="/de/wiki/controls">Steuerung</a>.</li>
<li><b>Escape</b> geht Schritt für Schritt zurück: Es schliesst ein offenes Menü, leert dann die Auswahl und schaltet danach den Kartencursor aus.</li>
</ul>`,
      related: ["controls", "getting-started", "attacking", "notifications"],
    },
    {
      page: "notifications",
      slug: "notifications",
      nav: "Ereignisse & Benachrichtigungen",
      title: "Ereignisse & Benachrichtigungen" + SUFFIX,
      description:
        "Die Ereignisliste von Swarm MMO hält fest, was mit deinen Planeten, Sonnen und Schwarzen Löchern passiert ist. Abonnements, Stummschalten, Push.",
      heading: "Ereignisse & Benachrichtigungen",
      lead: "Die Ereignisliste hält fest, was mit deinen Körpern passiert ist, und wovon du erfährst.",
      body: `
<p>Der Eintrag <b>Verlauf</b> in der Navigation öffnet die <b>Ereignisse</b>. Sie listen Vorfälle an den Körpern in deinem Besitz, das Neueste zuerst, und tragen einen Punkt, solange darin etwas Ungelesenes steht. Deine letzten <b>${b.logsKept}</b> Einträge werden behalten. Jeder Eintrag mit einem Ort zeigt ihn als "bei x, y" mit einem Knopf <b>Zeigen</b>, der die Karte dorthin verschiebt, auf jedem Gerät. Ein Clan- oder Kommandozentrale-Eintrag hat keinen Ort zum Zeigen.</p>
<h2>Abonnements</h2>
<p>Der Abschnitt <b>Abonnements</b> oben in der Liste wählt, welche Vorfälle festgehalten werden, in fünf Gruppen:</p>
<ul>
<li><b>Planeten:</b> angegriffen, erobert, verloren, unterstützt und ein Start, der auf einen deiner Planeten zielt.</li>
<li><b>Sonnen:</b> dieselben fünf für <a href="/de/wiki/suns">Sonnen</a>.</li>
<li><b>Schwarze Löcher:</b> nochmals dieselben fünf, dazu <b>Schwarzes Loch instabil</b>, wenn deins beginnt, seine eigene Garnison aufzuzehren, mit der Angabe, wie viele Stunden das noch reicht, und <b>Galaxie kollabiert</b>, falls diese Garnison ausgeht; getrennt gehalten, weil dich der Verlust eines Schwarzen Lochs die Galaxie kostet.</li>
<li><b>Clan:</b> Einladungen, Beitritt, Ausschluss und ein Körper, der einem Clanmitglied gegeben oder von einem erhalten wurde, und Ereignisse zu <b>Nichtangriffspakten</b>: angeboten, angenommen, gekündigt, Angebot verworfen, beendet und ein an einen Pakt verlorener Schwarm (siehe <a href="/de/wiki/clans">Clans</a>).</li>
<li><b>Sonstiges:</b> ein <a href="/de/wiki/meteorites">Meteorit</a>, der auszahlt, eine Einladung, die auszahlt, eine Zeile pro Durchlauf der <a href="/de/wiki/command-center">Kommandozentrale</a> und eine pro Meldung einer Beobachtung.</li>
</ul>
<p>Jede Gruppe hat einen Schalter, der alles darin auf einmal stummschaltet oder zurückholt. Öffne eine Gruppe, um ihre Einträge einzeln zu setzen.</p>
<p>Stummschalten hält den Vorfall davon ab, überhaupt festgehalten zu werden, es kommt also nichts in der Liste an und es wird nichts verschickt. Bereits gespeicherte Einträge kommen zurück, wenn du die Art wieder einschaltest; was in der Zwischenzeit passiert ist, ist weg.</p>
<p>Greift derselbe Spieler deine Planeten, Sonnen, Basen oder Schwarzen Löcher erneut an, unterstützt sie oder startet darauf, und sein früherer Eintrag dieser Art ist bei irgendeinem Körper dieser Art (irgendeiner deiner Planeten, irgendeine deiner Sonnen und so weiter) noch ungelesen und sein letztes Ereignis weniger als ${b.logGroupMinutes} Minuten alt, wird das neue Ereignis diesem Eintrag hinzugefügt, statt einen eigenen zu bekommen. Der Eintrag zeigt die Gesamtzahl der Sonden, Supersonden oder Megasonden und wie oft es passiert ist, und wandert an den Anfang des Fensters, mit Verweis auf den zuletzt getroffenen Körper. Das Öffnen der Ereignisse markiert alles als gelesen, das nächste Ereignis beginnt also einen neuen Eintrag. Eroberungen, Verluste sowie Clan-, Basis- und Kommandozentrale-Einträge werden nie zusammengelegt.</p>
<h2>Push-Benachrichtigungen</h2>
<p>Unter den Abonnements sitzt ein Schalter für <b>Push-Benachrichtigungen</b>, in Browsern, die sie unterstützen. Ist er an, kommt das erste Ereignis einer Gruppe als Benachrichtigung auf diesem Gerät an, und jede zusammengelegte Wiederholung aktualisiert diese Benachrichtigung leise, ohne Ton und Vibration, statt eine weitere zu schicken. Das gilt pro Gerät, auf dem Handy einschalten lässt den Desktop also, wie er war, und eine stummgeschaltete Art schickt nichts. Bis zu <b>${b.pushDevices}</b> Geräte können gleichzeitig angemeldet sein; schaltest du darüber hinaus eines ein, hört das am längsten angemeldete auf, Benachrichtigungen zu bekommen.</p>
<p>Eine Beobachtung aus der <a href="/de/wiki/command-center">Kommandozentrale</a> kann bei einer Meldung auch eine E-Mail senden, wenn du im Preset <b>Auch per E-Mail benachrichtigen</b> ankreuzt.</p>`,
      related: ["controls", "attacking", "black-holes", "clans"],
    },
    {
      page: "rules",
      slug: "rules",
      nav: "Regeln",
      title: "Regeln" + SUFFIX,
      description:
        "Die Regeln von Swarm MMO: kein Cheating oder Bots, kein beleidigender Chat, keine anstössigen Namen, kein Griefing. Strafen von Verwarnung bis Entfernung.",
      heading: "Regeln",
      body: `
<ul>
<li><b>Kein Cheating oder Bots:</b> keine Bots, Skripte, Makros, Browser-Erweiterungen oder veränderten Clients, die für dich spielen, und keine Ausnutzung von Fehlern. Die Automatisierungen im Spiel und die <a href="/de/wiki/command-center">Kommandozentrale</a> sind erlaubt.</li>
<li><b>Kein beleidigender Chat:</b> keine Belästigung, Beleidigungen, Drohungen, Beschimpfungen oder Hassrede, weder im globalen Chat noch im Clanchat.</li>
<li><b>Kein anstössiger Name:</b> das gilt für deinen Benutzernamen, den Namen deines Clans und die Namen, die du Körpern auf der Karte gibst.</li>
<li><b>Kein Griefing:</b> anderen Spielern das Spiel absichtlich auf eine Weise verderben, die nicht zum normalen Spiel gehört. Einen Spieler anzugreifen, seine Sonnen zu nehmen und sein Reich auszulöschen gehört zum normalen Spiel.</li>
</ul>
<p>Um einen Spieler zu melden, der gegen eine davon verstösst, klicke auf <b>Melden</b> auf seiner Spielerkarte oder bei einer seiner Nachrichten im globalen Chat und wähle die Regel als Grund.</p>
<h2>Strafen</h2>
<p>Moderatoren wählen die Strafe passend zum Vorfall und danach, ob er sich wiederholt hat. Jede Strafe kommt mit Begründung ins öffentliche Moderationsprotokoll; Details stehen unter <a href="/de/wiki/moderation">Moderation</a>.</p>
<ul>
<li><b>Verwarnung:</b> eine Meldung, die du beim nächsten Öffnen des Spiels siehst.</li>
<li><b>Stummschaltung:</b> Du kannst im globalen Chat und im Clanchat nichts schreiben, für eine festgelegte Zeit von bis zu <b>${b.modBanDays} Tagen</b>.</li>
<li><b>Namen zurücksetzen:</b> Dein Benutzername wird zu einem erzeugten <b>Guest-...</b>-Namen, und die Namen, die du Körpern gegeben hast, werden gelöscht.</li>
<li><b>Sperre:</b> eine Suspendierung für eine festgelegte Zeit von bis zu <b>${b.modBanDays} Tagen</b>. Du kannst nicht angreifen, ausbauen, chatten, umbenennen oder neu starten. Du behältst dein Reich, und deine Automatisierungen laufen weiter.</li>
<li><b>Entfernung aus dem Spiel:</b> Jeder Planet, jede Sonne, jede Basis und jedes Schwarze Loch, die du hältst, wird neutral, du verlässt deinen Clan, und das Konto ist für immer gesperrt. Mit der E-Mail-Adresse und dem Gerät lässt sich kein neues Konto erstellen.</li>
</ul>`,
      related: ["moderation", "automation", "command-center", "clans"],
    },
    {
      page: "moderation",
      slug: "moderation",
      nav: "Moderation",
      title: "Moderation" + SUFFIX,
      description:
        "Moderatoren in Swarm MMO verwarnen, stummschalten, sperren und entfernen Spieler. Aktionen, Zweitfreigabe, Tageslimits und das öffentliche Protokoll.",
      heading: "Moderation",
      body: `
<p>Moderatoren sind Spieler, die der Besitzer des Spiels ernannt hat. Im Chat und auf ihrer Spielerkarte tragen sie neben dem Namen ein <b>Mod</b>-Abzeichen. Ein Moderator kann nicht gegen sich selbst, gegen einen anderen Moderator oder gegen den Besitzer vorgehen, und jede Aktion braucht eine schriftliche Begründung.</p>
<h2>Wo Moderatoren handeln</h2>
<p>Klick auf der Karte, in der Rangliste oder bei einem Chatnamen auf einen Spieler, um seine Spielerkarte zu öffnen; die Aktionen eines Moderators stehen dort. Das Panel <b>Moderation</b>, das du über das <b>Konto</b>-Panel öffnest, listet die offenen Vorschläge, die auf einen zweiten Moderator warten, und das Moderationsprotokoll.</p>
<h2>Aktionen</h2>
<ul>
<li><b>Verwarnen:</b> Der Spieler sieht beim nächsten Öffnen des Spiels eine Meldung und schliesst sie.</li>
<li><b>Chatnachricht löschen:</b> Entfernt eine Nachricht aus dem globalen Chat.</li>
<li><b>Namen zurücksetzen:</b> Der Benutzername wird zu einem erzeugten <b>Guest-...</b>-Namen, und alle Namen, die der Spieler Körpern gegeben hat, werden gelöscht.</li>
<li><b>Stummschalten:</b> Der Spieler kann im globalen Chat und im Clanchat nichts schreiben.</li>
<li><b>Sperren:</b> Der Spieler kann nicht angreifen, ausbauen, chatten, umbenennen oder neu starten. Seine Automatisierungen und geplanten Vorlagen der Kommandozentrale laufen weiter, und er kann Automatisierungen weiterhin ausschalten.</li>
<li><b>Automatisierungen zurücksetzen:</b> Löscht alle Relais- und Ausbau-Automatisierungen und nimmt alle geplanten Vorlagen der Kommandozentrale aus dem Zeitplan. Die gespeicherten Vorlagen bleiben erhalten.</li>
<li><b>Entfernen:</b> Jeder Planet, jede Sonne, jede Basis und jedes Schwarze Loch des Spielers wird neutral und behält seine Sonden. Seine Schwärme und Automatisierungen werden gelöscht, er verlässt seinen Clan (ein von ihm geführter Clan wird aufgelöst) und wird dauerhaft gesperrt. Mit der E-Mail-Adresse und dem Gastgerät lässt sich kein neues Konto erstellen.</li>
</ul>
<h2>Einen Spieler melden</h2>
<p>Klick auf der Karte eines anderen Spielers oder bei einer seiner Nachrichten im globalen Chat auf <b>Melden</b>, um ihn den Moderatoren zu melden. Wähle einen Grund (Cheating oder Bots, beleidigender Chat, anstössiger Name, Griefing oder Sonstiges) und füge bei Bedarf eine Notiz hinzu. Eine Meldung aus dem Chat enthält die Nachricht, sodass Moderatoren sie auch lesen können, nachdem der Chat weitergelaufen ist.</p>
<p>Nur Moderatoren sehen Meldungen; deine eigenen siehst du auf der Karte als <b>Du hast diesen Spieler gemeldet</b>. Pro Spieler kann eine Meldung offen sein, und du kannst höchstens <b>${b.modReportsPerDay}</b> Meldungen in 24 Stunden abgeben, gerechnet ab der ersten. Gesperrte Spieler können nicht melden.</p>
<p>Die Meldungen stehen in der Warteschlange <b>Meldungen</b> oben im Fenster <b>Moderation</b>, nach Spieler gruppiert und mit den meistgemeldeten zuerst. Eine Meldung wird geschlossen, wenn ein Moderator gegen den Spieler vorgeht, wenn ein Moderator sie verwirft (das Verwerfen kommt ins Moderationsprotokoll) oder nach <b>${b.modReportExpiryDays} Tagen</b>.</p>
<h2>Ein Moderator oder zwei</h2>
<p>Ein Moderator allein kann verwarnen, eine Nachricht löschen, einen Namen zurücksetzen, Automatisierungen zurücksetzen und für bis zu <b>${b.modSoloBanHours} Stunden</b> stummschalten oder sperren. Er kann auch eine Sperre oder Stummschaltung aufheben, die ein einzelner Moderator verhängt hat.</p>
<p>Ein zweiter Moderator muss zustimmen bei einer Sperre oder Stummschaltung über ${b.modSoloBanHours} Stunden (höchstens <b>${b.modBanDays} Tage</b>), bei einer Entfernung und beim Aufheben einer Sperre oder Stummschaltung, die zwei Moderatoren brauchte. Die Aktion läuft, sobald der zweite Moderator zustimmt. Ein Vorschlag, dem niemand zustimmt, verfällt nach <b>${b.modProposalExpiryHours} Stunden</b>.</p>
<h2>Tageslimits</h2>
<p>In beliebigen 24 Stunden darf ein Moderator höchstens <b>${b.modSoloSanctionsPerDay}</b>-mal allein handeln für Verwarnungen, gelöschte Nachrichten, Namensrücksetzungen, Stummschaltungen und Sperren, und <b>${b.modSoloResetsPerDay}</b>-mal für das Zurücksetzen von Automatisierungen. Darüber hinaus braucht jede weitere Aktion einen zweiten Moderator.</p>
<h2>Öffentliches Protokoll</h2>
<p>Jede Aktion wird im Moderationsprotokoll festgehalten, das alle Spieler lesen können. Auch Sperren sind öffentlich: Die Karte eines gesperrten Spielers weist darauf hin. Entzieht der Besitzer einem Moderator die Rolle, werden die Sperren und Stummschaltungen aufgehoben, die dieser Moderator allein verhängt hat.</p>
<h2>Wenn du gesperrt bist</h2>
<p>Ein gesperrter Spieler sieht einen Bildschirm mit dem Grund und dem Zeitpunkt, an dem die Sperre endet, oder dem Hinweis, dass sie dauerhaft ist.</p>`,
      related: ["rules", "controls", "automation", "clans", "notifications"],
    },
    {
      page: "cosmetics",
      slug: "cosmetics",
      nav: "Credits & Skins",
      title: "Credits & Skins" + SUFFIX,
      description:
        "Credits sind die optionale Premiumwährung von Swarm MMO für Skins, Emotes und Farben. Kauf sie oder verdiene sie mit Meteoriten und Quests.",
      heading: "Credits & Skins",
      body: `
<p>Credits kaufen Kosmetik und Werkzeuge, um ein Reich zu verwalten, das du schon hast. Sie bringen nie Sonden, Produktion oder Kampfkraft.</p>
<h2>Was sie kaufen</h2>
<ul>
<li><b>Skins:</b> animierte Looks für deine Planeten, Sonnen und Schwärme, die alle sehen. Vor dem Kauf live ansehen.</li>
<li><b>Partikeleffekte:</b> ein Zusatz auf einem beliebigen Skin, der das Aussehen der einzelnen Partikel ändert: Leuchten oder Spur.</li>
<li><b>Emotes:</b> Schädel, Gehirn und Bombe, zusätzlich zu den sechs kostenlosen weiter unten.</li>
<li><b>Farbe:</b> färb dein Reich um (${b.setColourCredits} Credits pro Änderung). Der Regler zeigt Farben so, wie sie im aktuellen <b>Farbsehen</b>-Modus aussehen werden. Unter einer <b>Farbsehen</b>-Einstellung ausser Standard wird deine Farbe je nach Farbton unterschiedlich stark aufgehellt dargestellt, nur auf deinem eigenen Bildschirm.</li>
<li><b>Upgrades zurücksetzen:</b> im Technik-Panel alle in Technologie investierte Energie erstatten und auf Stufe 0 zurücksetzen (${b.upgradeResetCredits} Credits).</li>
<li><b>Eine Technologie erstatten:</b> im Technik-Panel eine Technologie auf Stufe 0 zurücksetzen und ihre Energie zurückerhalten (${b.techRefundCredits} Credits). Eine Technologie, von der eine andere abhängt, lässt sich erst erstatten, wenn die darauf aufbauenden erstattet sind.</li>
<li><b><a href="/de/wiki/command-center">Kommandozentrale:</a></b> Planeten, Sonnen, Schwarze Löcher und Basen nach Bedingung auswählen und eine Aktion auf alle anwenden, eine gespeicherte Abfrage nach Zeitplan oder bei einem Ereignis laufen lassen oder eine Bedingung beobachten und bei Erfüllung eine Zeile in den Ereignissen erhalten (${b.commandCentreCredits} Credits für ${b.commandCentreDays} Tage, oder ${b.commandCentreDayCredits} für einen einzelnen Tag).</li>
<li><b>Boost für die CPU-Regeneration:</b> x${b.cpuBoostMultiplier} CPU-Regeneration der Kommandozentrale für ${b.cpuBoostHours} Stunden (${b.cpuBoostCredits} Credits), solange die Kommandozentrale gemietet ist.</li>
</ul>
<h2>Woher sie kommen</h2>
<p>Du kaufst sie im Anpassen-Panel (das Palettensymbol) oder verdienst sie auf drei Arten:</p>
<ul>
<li>Einen <a href="/de/wiki/meteorites">Meteoriten</a> seine Stunde lang halten: ${b.meteoriteReward} Credit.</li>
<li>Jede der fünf <a href="/de/wiki/getting-started">Quests</a> abschliessen: je ${b.questReward} Credits, einmalig.</li>
<li>Einen Spieler einladen, der ${b.referralQualifyEnergy} Energie insgesamt erreicht: ${b.referralReward} Credits.</li>
</ul>
<p>Verdienen funktioniert auf einem Gastkonto, und als Gast verdiente Credits wandern mit in das Konto, in das du dich einloggst. Zum Ausgeben braucht es eine bestätigte E-Mail: Auf einem Gastkonto bleiben Kaufen, Umfärben und das Zurücksetzen von Upgrades deaktiviert, und die Schaltfläche nennt den Grund.</p>
<p>Credit-Pakete zeigen ihren Preis in der Währung deiner Browsersprache und -region, und in US-Dollar, wenn keine passt. Die Checkout-Seite belastet dich in der Landeswährung des Ortes, von dem aus du zahlst, der Betrag dort kann also vom Panel abweichen. Muss Stripe umrechnen, kommt eine Umrechnungsgebühr von 2 bis 4% dazu; wer in der Originalwährung zahlt, vermeidet sie. Der Checkout akzeptiert auch Alipay und belastet in chinesischen Yuan, wenn du aus China zahlst. Das Paket mit den meisten Credits fürs Geld trägt das Etikett <b>Bestes Angebot</b>. Ab und zu läuft ein Bonus-Sale: Jedes Paket bringt zum normalen Preis zusätzliche Credits, und das Panel zeigt den Bonus pro Paket samt Restzeit. Sales beginnen zu unregelmässigen Zeiten und an festen Daten, etwa an Weihnachten ab dem 24. Dezember. Läuft einer, öffnet sich beim Start einer Sitzung ein Popup mit denselben Angeboten.</p>
<h2>Einladungslinks</h2>
<p>Im Anpassen-Panel steht auch dein Einladungslink, <code>swarm-mmo.com/?ref=CODE</code>. Startet jemand darüber ein neues Konto und erreicht <b>${b.referralQualifyEnergy} Energie insgesamt</b>, bekommst du <b>${b.referralReward} Credits</b>. Für wie viele Einladungen du bezahlt wirst, ist nicht begrenzt. Einladungen zahlen doppelt, <b>${b.referralCampaignReward} Credits</b>, während Einladungsevents: drei Tage lang ab dem Valentinstag (${b.inviteValentinesDay}. Februar) und ab dem Internationalen Tag der Freundschaft (${b.inviteFriendshipDay}. Juli) sowie zu zufälligen Zeiten etwa einmal im Monat. Das neue Konto muss gestartet werden, während ein Event läuft; es zahlt den doppelten Betrag auch dann, wenn es die Schwelle erst danach erreicht. Die Einladungszeile im Anpassen-Panel zeigt, solange eines läuft, den doppelten Betrag und die Restzeit.</p>
<p>Energie kommt aus Sonnen im Besitz, 1 pro Sonne und Minute, diese Schwelle sind also rund ${b.referralQualifyHours} Stunden mit einer Sonne. Die Belohnung kommt lange nach der Anmeldung, und nur wenn der Spieler bleibt. Im selben Panel siehst du, wie viele du eingeladen hast und wie viele ausgezahlt haben.</p>
<h2>Emotes</h2>
<p>Ein Emote ist ein kleines Symbol, das du auf einem deiner eigenen Körper anheftest: einem Planeten, einer Sonne, einer Basis, einem Meteoriten oder einem Schwarzen Loch. Alle auf der Karte sehen es direkt über dem Körper für <b>${b.emoteLifetimeMinutes} Minuten</b>, dann verblasst es und verschwindet.</p>
<p>Öffne das Rad deines eigenen Planeten, deiner Sonne, Basis oder deines Schwarzen Lochs und wähle <b>Emote</b>, um eines auszuwählen. Einen eigenen Meteoriten anzuklicken öffnet das Emote-Rad direkt. Das Rad bietet sechs kostenlose Emotes (Schild, gekreuzte Schwerter, wütendes Gesicht, lachendes Gesicht, Fragezeichen, Ausrufezeichen), dazu alle, die du gekauft hast. Ein Körper trägt höchstens ein Emote gleichzeitig; ein anderes zu wählen ersetzt es und setzt den Timer zurück, und <b>Leeren</b> nimmt es vorzeitig wieder ab. Du kannst höchstens <b>${b.emoteMaxActive}</b> Emotes gleichzeitig auf der Karte zeigen, und ein Emote verschwindet, wenn der Körper, auf dem es sitzt, den Besitzer wechselt oder die Karte verlässt.</p>
<p>Drei weitere, Schädel, Gehirn und Bombe, werden im Anpassen-Panel unter <b>Emotes</b> für Credits verkauft und schliessen sich dem Rad an, sobald du sie gekauft hast.</p>
<h2>Namen</h2>
<p>Öffne das Rad deines eigenen Planeten, deiner Sonne, Basis oder deines Schwarzen Lochs und wähle <b>Name</b>, um ihm einen Namen zu geben, bis zu <b>${b.maxBodyNameLength} Zeichen</b>. Lässt du das Feld leer, wird der Name entfernt. Ein Name ist weltweit eindeutig, unabhängig von Gross- und Kleinschreibung, "Vega" und "VEGA" können also nie gleichzeitig existieren. Benennen braucht eine bestätigte E-Mail, genauso wie der Benutzername. Ein Gastkonto hat keinen Eintrag Name.</p>
<p>Ein Name bleibt am Körper, wenn er durch Einnahme oder als Geschenk an ein Clanmitglied den Besitzer wechselt; ändern kann ihn danach nur noch der neue Besitzer. Er steht unter dem Körper auf der Karte, als Tooltip, wenn der Zeiger darauf steht, in der Mitte seines Rads, sowie in den Listen des Fokus-Panels und der Kommandozentrale. Der Name eines Schwarzen Lochs benennt auch seine Galaxie, zu sehen auf der Galaxienscheibe in der am weitesten herausgezoomten Ansicht (siehe <a href="/de/wiki/black-holes">Schwarze Löcher</a>). Der Name verschwindet mit dem Körper: Eine kollabierte Galaxie verliert jeden Namen darin, und eine Basis verliert ihren Namen, wenn sie verschwindet. Meteoriten lassen sich nicht benennen.</p>`,
      related: ["meteorites", "energy-and-tech", "getting-started", "command-center"],
    },
    {
      page: "command-center",
      slug: "command-center",
      nav: "Kommandozentrale",
      title: "Kommandozentrale" + SUFFIX,
      description:
        "Die Kommandozentrale ist ein mietbares Panel in Swarm MMO, das Planeten, Sonnen, Schwarze Löcher und Basen auswählt und eine Aktion auf alle anwendet.",
      heading: "Kommandozentrale",
      lead:
        "Ein Abfragewerkzeug für ein Reich, das zu gross zum Durchklicken ist. Auswahl treffen, Filter stapeln, eine Aktion wählen, auf jeden Treffer anwenden.",
      body: `
<p>Die Kommandozentrale kostet <b>${b.commandCentreCredits} Credits für ${b.commandCentreDays} Tage</b>, oder <b>${b.commandCentreDayCredits} Credits für einen einzelnen Tag</b>, und braucht ein bestätigtes Konto. Öffne sie über Reich in der Navigation. Eine Verlängerung vor Ablauf legt die Tage des gewählten Plans auf die Restlaufzeit.</p>
<p>Das Panel öffnet sich auch ohne Miete. Arten, Filter, Aktionen und die Trefferzahlen funktionieren alle, du kannst also zuerst eine Abfrage bauen und lesen, was sie täte. Anwenden ist der Teil, den die Miete freischaltet. Automatiken, die du damit eingerichtet hast, laufen nach Ablauf weiter.</p>
<p>Das Panel zu schliessen behält die Abfrage, die du gerade baust, sie ist also noch da, wenn du es wieder öffnest, etwa nachdem du es geschlossen hast, um für <b>Kartenauswahl</b> einen Körper auf der Karte zu wählen.</p>

<h2>Auswahl</h2>
<p>Eine Art auf einmal: <b>Planeten</b>, <b>Sonnen</b>, <b>Schwarze Löcher</b> oder <b>Basen</b>. Planeten und Sonnen umfassen die eigenen. Schwarze Löcher und Basen umfassen alle der Welt, auch neutrale und feindliche, das Panel dient also nebenbei dazu, die leere Basis eines Feindes oder ein nicht kollabiertes Schwarzes Loch zu finden.</p>

<h2>Filter</h2>
<p>Filter werden mit UND verknüpft. Alle davon:</p>
<ul>
<li><b>Alle Arten:</b> Sonden über oder unter einer Zahl; innerhalb eines Abstands zu einem Punkt.</li>
<li><b>Alle Arten ausser Basen:</b> in einer bestimmten Galaxie. Eine Basis gehört zu keiner Galaxie, dieser Filter gilt also nicht für sie.</li>
<li><b>Planeten und Basen:</b> Stufe über, unter oder genau einer Zahl; auf Höchststufe (${b.maxPlanetLevel}); unter der Höchststufe; kann sein Upgrade bezahlen (Sonden bei einem Planeten, Supersonden bei einer Basis, beide zu ${b.upgradeCostPerLevel} &times; Stufe&sup2;).</li>
<li><b>Nur Planeten:</b> hat oder hat kein Auto-Upgrade; hat oder hat keine Sonden-Automatik; untätig, also weder noch; innerhalb oder ausserhalb des Radius einer befreundeten Sonne oder Basis (${b.sunRadius} Rastereinheiten bei einer Sonne, bis ${b.baseRadiusMax} bei einer Basis).</li>
<li><b>Planeten und Sonnen:</b> unter Angriff; die Automatik zielt auf dieselbe oder die nächsthöhere Stufe; ihre Schwelle liegt über oder unter einer Zahl; nahe am Ereignis, innerhalb eines Abstands, bei einer Vorlage, die bei einem Ereignis läuft.</li>
<li><b>Sonnen:</b> hat oder hat keine Supersonden-Automatik; mehr als N eigene Planeten im Radius der Sonne.</li>
<li><b>Schwarze Löcher und Basen:</b> eigene, neutrale oder in fremder Hand.</li>
<li><b>Nur Schwarze Löcher:</b> bereit zum Kollaps; eigene Sonnenkontrolle bei oder über einem Prozentsatz.</li>
</ul>
<p>Der Galaxien- und der Abstandsfilter benennen einen Ort statt einer Zahl, Knöpfe füllen sie also aus. <b>Kartenauswahl</b> liest den auf der Karte gewählten Planeten oder die gewählte Sonne; <b>Bildmitte</b> und <b>Galaxie im Bild</b> lesen die Kamera. Der Abstand zählt in Rastereinheiten, derselben Einheit, in der ein Sonnenradius von ${b.sunRadius} gemessen wird.</p>

<h2>Aktion</h2>
<p>Eine Aktion pro Durchlauf.</p>
<ul>
<li><b>Planeten:</b> Auto-Upgrade setzen oder entfernen; eine Stufe aufwerten; so weit aufwerten wie bezahlbar; Sonden-Automatik entfernen; Automatik zur nächsten befreundeten Sonne mit einer Schwelle von ${b.thresholdMin} bis ${b.thresholdMax} (die Untergrenze steigt mit der Stufe des Planeten selbst); Automatik auf ein auf der Karte gewähltes Ziel; einen Prozentsatz der Sonden zur nächsten befreundeten Sonne, auf ein gewähltes Ziel, auf den nächsten neutralen Planeten, auf die nächste neutrale Sonne oder auf den nächsten Planeten eines gewählten Spielers schicken; einen Prozentsatz der Sonden an den Körper des Ereignisses senden, bei einer Vorlage, die bei einem Ereignis läuft.</li>
<li><b>Sonnen:</b> Automatik zum Schwarzen Loch der Galaxie mit einer Schwelle von ${b.thresholdMin} bis ${b.thresholdMax}; Automatik auf eine gewählte Sonne; Supersonden-Automatik entfernen; einen Prozentsatz der Garnison zum Schwarzen Loch der Galaxie, auf eine gewählte Sonne oder auf die nächste neutrale Sonne schicken.</li>
<li><b>Basen:</b> eine Stufe aufwerten, oder so weit wie ihre Garnison reicht. Module baust du im Bau-Panel der Basis selbst, und sie trägt keine eigene Automatik, Aufwerten ist also alles, was es hier gibt.</li>
<li><b>Alle Arten:</b> die Treffer auf der Karte auswählen, was sie an die gewöhnliche Auswahlleiste übergibt; oder <b>Benachrichtigen</b>, was die Vorlage zu einer Beobachtung macht.</li>
</ul>
<p>Für Schwarze Löcher gibt es ausser Auswählen und Beobachten keine Sammelaktion. Eine Galaxie kollabieren zu lassen bleibt ein einzelner bewusster Klick.</p>
<p>Die Aktionen pro Körper lösen für jeden Körper ein eigenes Ziel auf: jeder Planet findet seine eigene nächste befreundete Sonne oder seinen nächsten neutralen Nachbarn, und jede Sonne speist das Schwarze Loch ihrer eigenen Galaxie. Die drei Aktionen auf neutrale Ziele sind die, mit denen man expandiert, und sie kosten am meisten CPU. Das Senden auf den nächsten neutralen Körper übergeht einen, den Schwärme, die schon unterwegs sind, von wem auch immer, ohnehin einnehmen: Sonden häufen sich auf einem schweren Nachbarn, bis er fällt, dann geht es zum nächsten weiter.</p>
<p>Der Angriff auf einen bestimmten Spieler läuft genauso, nur gegen dessen Planeten: neben dem Prozentsatz aus der Liste wählen, dann zielt jeder Planet auf den nächstgelegenen Planeten dieses Spielers in seiner eigenen Galaxie. Ein Planet, in dessen Galaxie der Spieler nichts hält, tut nichts. Sich selbst kann man nicht wählen.</p>

<h2>CPU</h2>
<p>Einen Befehl anzuwenden kostet CPU. Der Vorrat fasst <b>${b.cpuMax}</b> und füllt sich mit <b>${b.cpuRegenPerMin} pro Minute</b>, ein leerer Vorrat ist also nach ${b.cpuFullMinutes} Minuten wieder voll. Der Balken über Anwenden zeigt, was übrig ist und was der Befehl vor dir kosten würde.</p>
<p>Ein Regenerations-Boost ist verfügbar, solange die Miete läuft. Er kostet ${b.cpuBoostCredits} Credits und vervielfacht die Auffüllrate für die nächsten ${b.cpuBoostHours} Stunden um das ${b.cpuBoostMultiplier}-Fache auf ${b.cpuBoostRegenPerMin} pro Minute, ein leerer Vorrat ist dann also schon nach ${b.cpuBoostFullMinutes} statt ${b.cpuFullMinutes} Minuten wieder voll. Der Vorrat selbst wird dadurch nicht grösser, und wird der Boost erneut gekauft, während er noch läuft, verlängert das ihn um weitere ${b.cpuBoostHours} Stunden, statt sich zu stapeln.</p>
<p>Bezahlt wird pro Körper, den die Aktion tatsächlich ändert:</p>
<ul>
<li><b>${b.cpuCostOwn} CPU:</b> alles, was im eigenen Reich bleibt: Automatiken setzen oder entfernen, Planeten und Basen aufwerten und Sonden auf eigene Sonnen, Schwarze Löcher oder ein gewähltes Ziel schicken.</li>
<li><b>${b.cpuCostNeutralPlanet} CPU:</b> auf den nächsten neutralen Planeten schicken. Ein voller Vorrat nimmt ${b.cpuNeutralPlanetsPerPool} davon.</li>
<li><b>${b.cpuCostNeutralSun} CPU:</b> auf die nächste neutrale Sonne schicken.</li>
<li><b>${b.cpuCostHostile} CPU:</b> jede Änderung, die auf einen Körper eines anderen Spielers zielt, egal welche Aktion: ein gewählter fremder Planet oder eine fremde Sonne, der nächste Planet eines gewählten Spielers oder ein Schwarzes Loch, das jemand anderes hält. Clan-Verbündete zählen nicht. Ein voller Vorrat bezahlt ${b.cpuHostilePerPool} davon.</li>
</ul>
<p>Jeder Körper wird nach seinem eigenen Ziel berechnet, ein Befehl über Sonnen in mehreren Galaxien zahlt den höheren Preis also nur dort, wo das Schwarze Loch jemand anderem gehört.</p>
<p>Körper, die die Aktion in Ruhe lässt, kosten nichts, ein zweiter Durchlauf von "Auto-Upgrade setzen" über dasselbe Reich ist also gratis. Anwenden läuft ganz oder gar nicht, und ein Befehl, der grösser ist als ein voller Vorrat, muss per Filter eingeschränkt werden, ausser <b>Teilausführung erlauben</b> ist angehakt: dann läuft er auf so vielen Körpern, wie der Vorrat bezahlt, und stoppt dort; abgelehnt wird er nur, wenn der Vorrat nicht einmal eine einzige Änderung bezahlen kann. Ein geplanter Durchlauf greift auf denselben Vorrat zu und folgt derselben Regel.</p>

<p>Jede Prüfung einer Beobachtung kostet pauschal <b>${b.watchCpuCost} CPU</b>, egal wie viele Körper sie trifft. Kann der Vorrat eine Prüfung nicht bezahlen, wird sie übersprungen und ändert nichts.</p>

<h2>Zahlen vor dem Anwenden</h2>
<p>Die Fusszeile nennt <b>passend</b>, <b>ändert sich</b> und <b>übersprungen</b>.</p>
<ul>
<li><b>Passend</b> ist, wie viele Körper die Filter bestehen.</li>
<li><b>Ändert sich</b> lässt die weg, bei denen die Aktion nichts täte, etwa Auto-Upgrade auf einem Planeten, der es schon hat, oder einen neutralen Nachbarn, den Schwärme in der Luft schon abdecken.</li>
<li><b>Übersprungen</b> zählt Sendungen, die zu klein sind, um etwas zu landen. Sonden werden an einer Sonne im Verhältnis ${b.superProbeCost}:1 zu Supersonden und Supersonden an einem Schwarzen Loch im Verhältnis ${b.megaProbeCost}:1 zu Megasonden, und ein Ziel in einer anderen Galaxie hebt diese Grenzen um ihren Grenzzoll. Auch Sendungen, die das Kleinschwarm-Kontingent zurückhält, werden hier gezählt.</li>
</ul>
<p>Anwenden ist abgeschaltet, wenn sich nichts ändern würde.</p>
<p>Unter den Zahlen steht die Liste der Treffer, eine Zeile pro Körper: ID, Sondenzahl und, bei einem Planeten, seine Stufe. Ein Klick auf eine Zeile zentriert die Kamera auf diesen Körper. Ein Klick auf eine Spaltenüberschrift ordnet die Liste nach dieser Spalte, ein weiterer Klick auf dieselbe Überschrift kehrt die Reihenfolge um; beim Öffnen ist sie nach Sonden geordnet, die höchste zuerst. Die Liste ist in Seiten aufgeteilt, sodass eine Abfrage mit mehr Treffern, als auf eine Seite passen, trotzdem alle auflistet.</p>

<h2>Vorlagen</h2>
<p>Eine fertig gebaute Abfrage lässt sich unter einem Namen speichern und später wieder laden, bis zu ${b.commandPresets} Stück. Eine Vorlage hält das Subjekt, die Filter, die Aktion und ihren Wert fest, dazu das auf der Karte gewählte Ziel oder den aus der Liste gewählten Spieler. Ein Name, den es schon gibt, wird überschrieben.</p>
<p>Speichern lässt sich nur eine Abfrage, die das Panel auch anwenden würde; eine Aktion mit Ziel braucht also vorher ein gewähltes Ziel. Ist das Ziel beim nächsten Laden verschwunden, kommt alles andere zurück und Anwenden fragt nach einem neuen.</p>

<h2>Zeitpläne</h2>
<p>Jede Vorlage hat ein Minutenfeld und eine Schaltfläche „Planen“, von <b>${b.commandScheduleMinMinutes} Minuten</b> bis <b>${b.commandScheduleMaxHours} Stunden</b>. Ein Zeitplan startet nur den Timer, der erste Durchlauf folgt also erst ein Intervall später; Anwenden führt die Vorlage weiterhin sofort aus. Eine geplante Vorlage zeigt, wie oft sie läuft, wann der nächste Durchlauf ansteht, das Ergebnis des letzten und eine Schaltfläche „Stopp“.</p>
<p>Ein geplanter Durchlauf ist Anwenden ohne den Klick: dieselbe Mietpflicht, derselbe CPU-Preis pro geändertem Körper, und standardmässig läuft er ganz oder gar nicht. Eine Vorlage, die mit angehaktem <b>Teilausführung erlauben</b> gespeichert wurde, läuft statt übersprungen zu werden auf so vielen Körpern, wie der Vorrat deckt. Ihr nächster geplanter Durchlauf setzt beim Körper nach dem zuletzt erreichten fort und beginnt wieder von vorn, sobald ein Durchlauf die ganze Liste durchläuft; Anwenden selbst startet immer beim ersten Körper. Der Durchlauf wird übersprungen, nicht verkürzt, wenn der vorige Durchlauf über dein Reich noch läuft, wenn die Miete der Kommandozentrale abgelaufen ist oder, ohne Teilausführung, wenn der Vorrat den ganzen Befehl nicht deckt; die Vorlage zeigt das an, und ein abgelaufener Zeitplan läuft von selbst weiter, sobald die Miete erneuert ist. Das unterscheidet sich von den Planeten- und Sonnenautomatiken, die über das Panel eingerichtet werden und über eine abgelaufene Miete hinweg weiterlaufen.</p>
<p>Kann die gespeicherte Abfrage nicht mehr laufen, etwa weil der Spieler, auf den sie zielt, verschwunden ist, stoppt der Zeitplan und die Vorlage zeigt das an. Die Aktion, die Treffer auf der Karte auswählt, lässt sich nicht planen, da sie im Browser stattfindet statt auf dem Server. Eine Vorlage zu löschen fragt zuerst nach einer Bestätigung und beendet danach ihren Zeitplan. Wird eine Vorlage unter demselben Namen überschrieben, bleibt der Zeitplan bestehen, es sei denn, die neue Abfrage lässt sich nicht planen; dann stoppt der Zeitplan. Jeder Durchlauf schreibt dieselbe Zeile in deine Ereignisse wie Anwenden.</p>

<h2>Auslöser</h2>
<p>Eine Vorlage kann statt nach Zeitplan bei einem Ereignis laufen. Jede Vorlage in der Liste hat eine Auswahl, wann sie läuft: <b>Nach Zeitplan</b> oder eines von <b>Anflug auf einen Planeten</b>, <b>Planet angegriffen</b>, <b>Planet verloren</b>, <b>Anflug auf eine Sonne</b> und <b>Sonne angegriffen</b>. Ein Anflug ist ein feindlicher Start auf einen deiner Körper, bemerkt beim Start, also vor der Ankunft. Eine Vorlage läuft bei einem Auslöser oder nach Zeitplan, nie beides: Ein Ereignis zu wählen stoppt ihren Zeitplan, sie zu planen stoppt ihren Auslöser. Beobachtungen haben keinen Auslöser.</p>
<p>Das erste Ereignis stellt den Auslöser scharf, und die Vorlage läuft <b>${b.triggerDelaySeconds} Sekunden</b> später, sodass eine Häufung von Ankünften zu einem Durchlauf wird. Danach ignoriert der Auslöser Ereignisse für <b>${b.triggerCooldownMinutes} Minuten</b>, egal was der Durchlauf bewirkt hat. Die Zeile der Vorlage zeigt, wie lange er sie noch ignoriert.</p>
<p>Ein ausgelöster Durchlauf ist Anwenden ohne den Klick: dieselbe Miete, derselbe CPU-Preis pro geänderten Körper, teilweise Ausführung wie gespeichert und dieselbe Zeile in den Ereignissen. Diese Zeile unter den Ereignissen stummzuschalten stoppt den Auslöser nicht.</p>
<p>Zwei Teile einer Abfrage gibt es nur für Auslöser. Der Filter für Planeten und Sonnen <b>nahe am Ereignis, innerhalb</b> eines Abstands behält die Körper nahe dem Ort des Ereignisses und lässt sich nicht mit <b>innerhalb eines Abstands zu einem Punkt</b> kombinieren. Die Planetenaktion <b>An den Körper des Ereignisses senden</b> schickt einen Prozentsatz der Sonden an den Körper, bei dem das Ereignis eintrat, mit ${b.cpuCostHostile} CPU berechnet, wenn er einem anderen Spieler gehört. Existiert dieser Körper beim Auslösen nicht mehr, wird der Durchlauf übersprungen und die Vorlage zeigt das an. Eine Abfrage mit einem von beiden lässt sich weder anwenden noch planen.</p>
<p>Beispiel: <b>Anflug auf einen Planeten</b> mit <b>nahe am Ereignis, innerhalb</b> 30 und <b>An den Körper des Ereignisses senden</b> 40 % schickt Verstärkung von nahen Planeten, bevor der Angriff eintrifft.</p>

<h2>Beobachtungen</h2>
<p>Die Aktion <b>Benachrichtigen</b> gibt es für jede Art. Sie hat eine Zahl, <b>mindestens Treffer</b>, von 1 bis ${b.watchThresholdMax}. Eine Beobachtung hat keine Schaltfläche „Anwenden“: Speichere sie als Vorlage und plane sie wie jede andere, von <b>${b.commandScheduleMinMinutes} Minuten</b> bis <b>${b.commandScheduleMaxHours} Stunden</b>.</p>
<p>Erreicht die Zahl der Treffer diese Zahl, schreibt die Beobachtung eine Zeile in die Ereignisse, mit dem Titel „Beobachtung“, die Vorlage und Trefferzahl nennt. Ihre Schaltfläche <b>Zeigen</b> bewegt die Karte zum ersten Treffer. Wie jede andere Zeile lässt sie sich unter Abonnements (Gruppe „Sonstiges“) stummschalten und erreicht die Push-Benachrichtigungen, falls diese aktiviert sind.</p>
<p>Eine Beobachtung meldet sich nur, wenn die Bedingung von nicht erfüllt zu erfüllt wechselt, und schweigt danach <b>${b.watchDedupHours} Stunden</b>. Ein Anstieg in dieser Zeit wird ignoriert, nicht verschoben: Für die nächste Meldung muss die Trefferzahl unter die Zahl fallen und sie nach Ablauf der ${b.watchDedupHours} Stunden wieder erreichen.</p>
<p>Ein Beobachtungs-Preset hat ein Kontrollkästchen <b>Auch per E-Mail benachrichtigen</b>, verfügbar sobald dein Konto eine bestätigte E-Mail-Adresse hat. Ist es angekreuzt, sendet die Meldung, die die Logzeile schreibt, zusätzlich eine E-Mail, nach derselben Regel: eine Meldung ist eine Logzeile und höchstens eine E-Mail. Du erhältst höchstens <b>${b.watchEmailsPerDay}</b> Beobachtungs-E-Mails pro UTC-Tag über alle Beobachtungen hinweg; darüber hinaus wird die Logzeile weiterhin geschrieben und nur die E-Mail entfällt. Eine E-Mail, die innerhalb einer Stunde nach der Meldung nicht versendet werden konnte, wird verworfen. Jede E-Mail enthält einen Link, der die E-Mail nur für diese Beobachtung abschaltet; sie schreibt danach weiter in die Ereignisse. Die Einstellung für E-Mails zu neuen Galaxien betrifft Beobachtungs-E-Mails nicht, und der Link betrifft diese Galaxie-E-Mails nicht.</p>
<p>Wie Zeitpläne prüfen Beobachtungen nicht, solange die Miete abgelaufen ist, und laufen nach der Verlängerung weiter. Die Vorlage zeigt das Ergebnis der letzten Prüfung und nach einer Meldung, wann sie kam und wie lange die Beobachtung noch schweigt.</p>

<h2>Forschungswarteschlange</h2>
<p>Die Kommandozentrale führt ausserdem eine Forschungswarteschlange für das <b>Technik</b>-Panel: bis zu <b>${b.researchQueueMax}</b> Technologiestufen, die der Reihe nach einmal pro Minute mit Energie gekauft werden. Bei abgelaufenem Abo pausiert sie und behält ihre Einträge. Die Einzelheiten stehen unter <a href="/de/wiki/energy-and-tech">Energie und Technologiebaum</a>.</p>

<h2>Grosse Reiche</h2>
<p>Ein Befehl läuft in Scheiben von bis zu ${b.commandBatchSize} Änderungen und setzt fort, bis er das Ende deiner Körper erreicht, wobei er die Filter unterwegs gegen die aktuellen Sondenzahlen neu prüft. Ist der Durchlauf fertig, landet eine Zeile in deinen Ereignissen. Auf Anwenden zu drücken zählt als eine Aktion gegen die Schubbremse auf der Seite <a href="/de/wiki/automation">Automatisierung</a>, egal wie viele Körper der Befehl danach anfasst.</p>`,
      related: ["automation", "planets", "suns", "cosmetics"],
    },
  ];
}
