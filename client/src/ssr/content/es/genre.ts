// Las páginas de género en español: el hub de la categoría y las comparativas que cuelgan
// de él.
//
// Responden a una búsqueda en vez de documentar una mecánica. Alguien llega desde una
// consulta como "juegos como ogame", no sabe nada del juego y decide en unos diez segundos
// si sigue leyendo. Por eso cada página dice qué es el juego, lo compara honestamente con
// aquello que la persona buscó y deja claro lo que no hace. Una página que solo vendiera
// sería una página puente, y merecería que la trataran como tal.
//
// Los cuerpos son HTML de confianza escrito a mano (con <b>/<table> a propósito) y se
// insertan en crudo. El resto se escapa, así que lleva un "&" a secas.
//
// Las cifras salen solo de `b`, para que una constante retocada mueva todos los idiomas.
//
// Sin JSX: los tests de Playwright importan este módulo.
import { PLAY_PATH } from "../../site.js";
import type { Balance } from "../numbers.js";
import type { GenreHubContent, GenrePage } from "../../types.js";

const SUFFIX = " — Swarm MMO";

export function genreHub(b: Balance): GenreHubContent {
  return {
    segment: "juegos-de-estrategia-espacial",
    // Query ownership, checked by keywordOwnership.test.ts: the hub owns the space MMO head
    // term since 82da813 (5 Oct 2026). Do not move it to the space-mmo article or the landing.
    title: "MMO espacial y estrategia espacial en navegador" + SUFFIX,
    description:
      "Juegos MMO espaciales comparados: OGame, EVE Online, DarkOrbit y Swarm MMO, por descarga, ritmo y mundo persistente. Y la estrategia espacial de navegador.",
    heading: "MMO espaciales y juegos de estrategia espacial en el navegador",
    lead: "Las dos mitades del género, las cuatro preguntas que las separan y dónde queda Swarm MMO.",
    introHtml: `
<p>La estrategia espacial en el navegador cubre dos tipos de juego bastante distintos, y casi todo lo que la gente quiere decir con "un juego como el que yo jugaba" se reduce a cuál de los dos tiene en la cabeza.</p>

<h2>Dos tipos de juego</h2>
<p><b>Constructores de imperio por ciclos.</b> Tienes un planeta, encolas edificios, esperas a que termine una mina y mandas flotas que llegan horas después. OGame es la referencia y casi todo el género mantiene su forma: varios recursos, un árbol de investigación, una cola de construcción, una alianza con la que coordinarte. Una sesión son unos minutos poniendo colas, y la espera ocurre estés mirando o no.</p>
<p><b>Juegos de territorio en tiempo real.</b> Arrastras unidades de un planeta a otro y la pelea se resuelve al llegar, en segundos. Galcon es la referencia. La producción es automática, no hay cola, y la única decisión es a dónde mandas lo que ya tienes. Una sesión dura lo que dure la partida.</p>
<p>Swarm MMO es la segunda forma corriendo con el reloj de la primera. Las sondas son el único recurso y arrastrar es la única orden que das, pero la galaxia es persistente y compartida: cada enjambre cruza un mapa por el que hay otra gente peleando al mismo tiempo, lo que lo convierte en un <a href="/es/juegos-de-estrategia-espacial/mmo-espacial">MMO espacial</a> y no en una partida cerrada.</p>

<h2>MMO espaciales de un vistazo</h2>
<table>
<thead><tr><th>Juego</th><th>Descarga</th><th>Ritmo</th><th>Mundo persistente</th></tr></thead>
<tbody>
<tr><td>OGame</td><td>No, navegador</td><td>Colas de construcción, flotas de horas</td><td>Sí, varios universos</td></tr>
<tr><td>EVE Online</td><td>Sí, cliente de PC</td><td>Vuelo y combate en tiempo real</td><td>Sí, un solo servidor compartido</td></tr>
<tr><td>DarkOrbit</td><td>Sí, cliente del juego</td><td>Combate de naves en tiempo real</td><td>Sí, varios servidores</td></tr>
<tr><td>Swarm MMO</td><td>No, navegador y móvil</td><td>Enjambres en tiempo real, sin cola de construcción</td><td>Sí, galaxias sin rondas</td></tr>
</tbody>
</table>
<p>La <a href="/es/juegos-de-estrategia-espacial/como-ogame">comparación con OGame</a> repasa la primera fila en detalle.</p>

<h2>Cuatro preguntas que vale la pena hacerse</h2>
<p>Las capturas de este género se parecen todas. Estas son las diferencias que cambian cómo se juega de verdad.</p>
<p><b>¿Sigue funcionando mientras no estás?</b> En Swarm MMO un planeta de nivel L produce L sondas por minuto estés conectado o no, hasta el nivel ${b.maxPlanetLevel}, y nada se pierde con el tiempo. Un planeta puede quedarse una semana sobre un montón de sondas. Lo mismo vale para los planetas de los demás, así que volver con un imperio más pequeño del que dejaste es un desenlace corriente y no un fallo.</p>
<p><b>¿Se puede comprar fuerza?</b> Los créditos compran skins, gestos, colores y el panel del Centro de mando, que cuesta desde ${b.commandCentreDayCredits} créditos por un solo día hasta ${b.commandCentreCredits} créditos por ${b.commandCentreDays} días. Nunca compran sondas, producción ni fuerza de combate. Los meteoritos pagan ${b.meteoriteReward} créditos y las ${b.questCount} misiones iniciales ${b.questCreditsTotal} créditos en total, así que se llega a la moneda sin gastar nada.</p>
<p><b>¿Termina?</b> Muchos juegos de estrategia de navegador van por rondas y borran a todo el mundo al final de cada una. Swarm MMO no tiene rondas. Tiene condición de victoria: controla todos los soles de una galaxia, toma el agujero negro de su centro, acumula ${b.collapseThreshold} megasondas encima y colápsalo. El colapso destruye esa galaxia, tus propios planetas incluidos, y sube para siempre la energía que produce después cada sol que tengas. Una galaxia también puede acabar por sí sola: un agujero negro sin guarnición se vuelve inestable el día ${b.instabilityDays} y acaba colapsándola sin pagar a nadie.</p>
<p><b>¿Funciona en el móvil?</b> Arrastrar, el modo Selección y los menús radiales se hicieron pensando tanto en la pantalla táctil como en el ratón, y la web se puede añadir a la pantalla de inicio como aplicación web progresiva. No hay una versión móvil aparte que vaya por detrás de la de escritorio.</p>

<h2>De dónde salen las cifras</h2>
<p>Todas las cifras de esta página salen de las constantes del propio juego. El <a href="/es/wiki">wiki</a> documenta el resto: producción y coste de mejoras en <a href="/es/wiki/planets">Planetas</a>, cómo se resuelve una pelea en <a href="/es/wiki/attacking">Ataque</a>, y el camino completo hasta un colapso en <a href="/es/wiki/black-holes">Agujeros negros</a>.</p>`,
    comparisonsHeading: "Si jugabas a otra cosa",
    questionsHeading: "Preguntas",
    guidesHeading: "Guías",
    guidesLeadHtml:
      'El wiki documenta cada mecánica con las cifras que usa el código. <a href="/es/wiki">Todos los temas</a>.',
    faq: [
      {
        question: "¿Cuál es el mejor juego de estrategia espacial para navegador?",
        answer:
          'No hay una única respuesta, porque el género se parte en constructores de imperio lentos y juegos de territorio rápidos, y cada mitad le va bien a gente distinta. Si quieres colas, investigación y flotas que tardan horas, lo tuyo es la familia de OGame. Si quieres dar un solo tipo de orden y verla resolverse en segundos, Swarm MMO o Galcon están más cerca. La <a href="/es/juegos-de-estrategia-espacial/como-ogame">comparativa con OGame</a> lo detalla.',
      },
      {
        question: "¿Los juegos de estrategia de navegador son siempre pay-to-win?",
        answer:
          "Muchos lo son, en el sentido concreto de que el dinero compra producción o velocidad de construcción. Vale la pena mirar qué hace en realidad la moneda de un juego antes de invertir tiempo. En Swarm MMO los créditos compran cosmética y un panel de interfaz, y nada que afecte a una pelea.",
      },
      {
        question: "¿Hay que instalar algo para jugar a Swarm MMO?",
        answer:
          "No. Funciona en cualquier navegador moderno, de escritorio o móvil, y entras como invitado sin cuenta. Vincular un correo mantiene tu progreso entre dispositivos.",
      },
      {
        question: "¿Cuánto dura una sesión?",
        answer:
          "Lo que quieras. Mandar un enjambre y verlo aterrizar lleva menos de un minuto, y la automatización puede sostener un imperio entre sesiones. El final de partida se mide en días, no en minutos.",
      },
    ],
  };
}

export function genrePages(b: Balance): GenrePage[] {
  return [
    {
      page: "space-mmo",
      slug: "mmo-espacial",
      nav: "MMO espacial gratis",
      // Query ownership, checked by keywordOwnership.test.ts: this article takes the
      // shared-galaxy angle so it does not compete with the hub or the landing page. 2db5eb9
      // gave it the landing title and both pages slipped; do not repeat that.
      title: "MMO espacial con una galaxia compartida" + SUFFIX,
      description:
        "Una galaxia persistente compartida por todos los jugadores, en el navegador: clanes, clasificación en directo, sin descarga ni cuenta. Gratis.",
      heading: "MMO espacial gratis en el navegador",
      lead: "Qué tiene de multijugador masivo, cómo es una sesión y qué cuesta.",
      body: `
<p>Swarm MMO es un MMO espacial gratis que funciona en el navegador: un juego de estrategia en tiempo real ambientado en una galaxia espiral. Todos los jugadores están en el mismo mapa al mismo tiempo, el mapa sigue funcionando aunque nadie lo esté mirando, y lo que tomas es tuyo hasta que alguien te lo quita. Funciona en una pestaña del navegador, en escritorio o en el móvil.</p>

<h2>Qué lo hace un MMO</h2>
<ul>
<li><b>Un mundo compartido.</b> No hay instancias, salas de espera ni partidas privadas. Apareces en una galaxia en marcha junto a otros jugadores, y se abren galaxias nuevas conforme se llenan las que ya existen.</li>
<li><b>Persistencia.</b> Un planeta de nivel L produce L sondas por minuto estés conectado o no, hasta el nivel ${b.maxPlanetLevel}. Los planetas de los demás jugadores hacen lo mismo, así que el mapa cambia mientras no estás.</li>
<li><b>Clanes.</b> Los miembros se refuerzan los planetas entre ellos en vez de atacarse, comparten un chat de clan, y una galaxia cuenta como conquistada cuando el clan tiene entre todos cada uno de sus soles.</li>
<li><b>Una clasificación pública.</b> La <a href="/es/leaderboard">clasificación</a> ordena a jugadores y clanes por la energía total conseguida.</li>
</ul>

<h2>Sondas, no naves espaciales</h2>
<p>Hay una sola unidad: la sonda. Las sondas son lo que producen los planetas, lo que mandas y lo que pelea. No hay clases de nave, ninguna flota que componer ni nada que pilotar. Arrastras desde un planeta tuyo hasta un objetivo, eliges cuántas sondas van, y vuelan hacia allí como un enjambre. Al llegar pelean contra la guarnición, y si quedan más de las tuyas que de las suyas, el planeta es tuyo.</p>
<p>Hay dos unidades mayores que salen de convertir sondas. Un sol convierte ${b.superProbeCost} sondas en una supersonda, y un agujero negro convierte ${b.megaProbeCost} supersondas en una megasonda. El final de partida se paga con esas.</p>

<h2>Una sesión típica</h2>
<p>Abres la pestaña, lees el registro de lo que pasó mientras no estabas, y decides a dónde mandar lo que produjeron tus planetas. Tomar un planeta sin dueño lleva menos de un minuto. La automatización puede mejorar planetas y mandar sondas por su cuenta, así que una sesión puede ser dos minutos revisando fronteras o toda una tarde empujando hacia el territorio de un vecino.</p>

<h2>Qué cuesta</h2>
<p>Nada. No hay que descargar nada ni crear una cuenta para empezar: entras como invitado y puedes vincular un correo más tarde para mantener tu imperio entre dispositivos. Los créditos compran skins, gestos, colores y el panel del Centro de mando, nunca sondas ni fuerza de combate. Los meteoritos pagan ${b.meteoriteReward} créditos y las ${b.questCount} misiones iniciales ${b.questCreditsTotal} créditos en total, así que los créditos se pueden ganar jugando.</p>

<h2>Cómo termina una galaxia</h2>
<p>Cada galaxia se puede ganar. Controla todos sus soles, toma el agujero negro de su centro, acumula ${b.collapseThreshold} megasondas encima y colápsalo. El colapso destruye la galaxia, tus propios planetas incluidos, y sube para siempre la energía que produce cada sol que tengas. El prestigio, la tecnología, los créditos y las skins se quedan en la cuenta, y siempre hay otra galaxia donde aparecer.</p>
<p><a href="${PLAY_PATH}?lang=es">Jugar</a> en el navegador, como invitado.</p>`,
      questionsHeading: "Preguntas",
      faq: [
        {
          question: "¿Swarm MMO es gratis?",
          answer:
            "Sí, del todo. Los créditos son opcionales, compran cosmética y un panel de interfaz, y se pueden ganar jugando sin pagar.",
        },
        {
          question: "¿Swarm MMO tiene naves espaciales?",
          answer:
            "No hay clases de nave. La unidad es la sonda, y las sondas se mueven en enjambres: arrastras desde un planeta tuyo hasta un objetivo y las sondas que elijas vuelan hacia allí. Un enjambre hace el papel que hace una flota en otros juegos MMO espaciales, con un solo tipo de unidad y nada que componer.",
        },
        {
          question: "¿Puedo jugar con amigos?",
          answer:
            "Sí. Funda un clan o únete a uno: los miembros del clan se refuerzan en vez de atacarse, y un clan puede tomar una galaxia que un jugador solo no puede. Fundar o unirse a un clan exige un correo verificado.",
        },
        {
          question: "¿Qué pasa con mis planetas cuando cierro sesión?",
          answer:
            "Siguen produciendo, y se pueden atacar. La automatización puede seguir mejorándolos y mandando sondas mientras no estás, y el registro muestra qué pasó cuando vuelves.",
        },
      ],
      wikiLinks: ["getting-started", "clans", "black-holes", "cosmetics"],
    },
    {
      page: "like-ogame",
      slug: "como-ogame",
      nav: "Juegos como OGame",
      title: "Juegos como OGame en el navegador, sin colas" + SUFFIX,
      description:
        "Cinco juegos como OGame: Astro Empires, Hades' Star, EVE Online, Travian y Swarm MMO, un MMO espacial gratis en el navegador sin colas de construcción.",
      heading: "Juegos como OGame",
      lead: "Los juegos más cercanos a OGame son Astro Empires y Hades' Star. Swarm MMO mantiene el universo compartido y las alianzas, y se deshace de las colas de construcción.",
      body: `
<p>Quien deja OGame suele querer las mismas cuatro cosas en otra parte: un universo que siga funcionando con la sesión cerrada, una alianza con la que ir, ataques que tarden un tiempo real en llegar y nada que instalar. Swarm MMO tiene las cuatro. En casi todo lo demás es un juego más pequeño y más tosco, y ese es el resumen honesto.</p>

<h2>Lado a lado</h2>
<table>
<thead><tr><th></th><th>OGame</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Recursos</td><td>Metal, cristal, deuterio, energía</td><td>Sondas, y energía de los soles</td></tr>
<tr><td>Cola de construcción</td><td>Central en el juego</td><td>Ninguna. La producción es automática</td></tr>
<tr><td>Producción sin conexión</td><td>Sí</td><td>Sí, ${b.maxPlanetLevel} sondas por minuto en el nivel máximo</td></tr>
<tr><td>Viaje de flota</td><td>De minutos a horas</td><td>Segundos, más si cruza una frontera de galaxia</td></tr>
<tr><td>Combate</td><td>Composición de naves, rondas, escombros</td><td>Gana el enjambre mayor; lo que le sobra se queda con el planeta</td></tr>
<tr><td>Alianzas</td><td>Alianzas con rangos</td><td>Clanes con rangos y visión compartida</td></tr>
<tr><td>Final</td><td>Sin final</td><td>Colapsar el agujero negro de una galaxia</td></tr>
<tr><td>Sesión</td><td>Minutos, varias veces al día</td><td>Minutos, o automatizada entre visitas</td></tr>
<tr><td>Instalación</td><td>Navegador</td><td>Navegador</td></tr>
</tbody>
</table>

<h2>Lo que de verdad es distinto</h2>
<p>La profundidad de OGame está en la preparación. Decides qué construir, en qué orden, contra qué vecino, y un asalto es el pago de un plan trazado días antes. Swarm MMO no tiene nada de esa maquinaria. Todos los planetas producen lo mismo, todas las órdenes son la misma orden, y las decisiones son de dónde y cuándo, no de qué.</p>
<p>La otra diferencia es el reloj. Un enjambre aterriza en segundos, así que una frontera puede moverse mientras miras. El reloj lento está en otra parte: la tecnología se compra con energía de los soles que tienes, llega al nivel ${b.maxTechLevel} y una subida completa cuesta ${b.techRunTotal} de energía, que es un objetivo medido en días. Cruzar una frontera de galaxia cuesta una parte del enjambre que depende del otro lado, hasta el enjambre entero contra una galaxia que todavía está dentro de sus primeros ${b.gracePeriodDays} días, así que el mapa tiene distancia real aunque nada viaje durante horas.</p>

<h2>Lo que Swarm MMO no tiene</h2>
<ul>
<li><b>Sin espionaje.</b> Ves lo que hay en un planeta si está en tu visión; no hay sondas que mandar a por un informe ni nada que esconder.</li>
<li><b>Sin composición de flota.</b> Hay una sola unidad. Una pelea la decide cuántos llegan, no qué son.</li>
<li><b>Sin cola de investigación.</b> Las tecnologías son un solo árbol de tecnologías de sondas, de bases y efectos de campo, compradas con energía y activas al instante.</li>
<li><b>Sin comercio, mercado ni expediciones.</b> No se le compra nada a otro jugador y no hay a dónde mandar una flota salvo contra algo.</li>
<li><b>Sin lunas ni campos de escombros.</b> Un enjambre destruido no deja nada.</li>
</ul>
<p>Si esas son las partes de OGame que te gustaban, las alternativas más cercanas son Hades' Star y Astro Empires, que mantienen las colas y el detalle de flota. Swarm MMO es el juego equivocado para ese antojo y no tiene sentido fingir lo contrario.</p>

<h2>Otros juegos como OGame</h2>
<ul>
<li><b>Astro Empires.</b> Un MMO espacial de navegador con bases, varios recursos, investigación y flotas que tardan un tiempo real en viajar. Lo más parecido a la estructura de OGame.</li>
<li><b>Hades' Star.</b> Estrategia espacial en móvil y PC, con colonias, rutas comerciales y corporaciones que hacen el papel de alianza.</li>
<li><b>EVE Online.</b> Un solo universo compartido con una economía profunda, pero con cliente que descargar, y pilotas una nave en vez de dirigir un imperio desde arriba.</li>
<li><b>Travian.</b> La misma fórmula de navegador de recursos, colas de construcción y alianzas, ambientada en la Antigüedad en vez de en el espacio.</li>
<li><b>Swarm MMO.</b> Una galaxia compartida y persistente en el navegador, con un recurso, sin cola de construcción y con ataques que aterrizan en segundos.</li>
</ul>

<h2>Lo que sí se traslada</h2>
<p>La costumbre que mejor viaja es la atención a la frontera. Que cambien de color planetas cerca de los tuyos significa que alguien se expande hacia ti, y la respuesta es la de siempre: refuerza los que pienses mantener y mejóralos. Una mejora cuesta ${b.upgradeCostPerLevel} &times; nivel&sup2; sondas, así que ${b.upgradeToLevel2} para el nivel 2, ${b.upgradeToLevel3} para el 3, ${b.upgradeToLevel4} para el 4, hasta el nivel ${b.maxPlanetLevel}.</p>
<p>Los clanes funcionan como una alianza. Los miembros comparten visión, pueden reforzarse los planetas entre ellos, y una galaxia cuenta como conquistada cuando el clan tiene entre todos cada uno de sus soles, que es lo que hace tomable el agujero negro.</p>
<p><a href="${PLAY_PATH}?lang=es">Jugar</a> no cuesta nada y no pide cuenta, así que la forma más barata de saber si el cambio te encaja son unos cinco minutos.</p>`,
      questionsHeading: "Preguntas",
      faq: [
        {
          question: "¿Qué juegos hay como OGame?",
          answer:
            "Astro Empires es el más parecido en estructura: un MMO espacial de navegador con recursos, investigación y flotas lentas. Hades' Star y EVE Online mantienen el universo compartido en móvil y PC. Swarm MMO mantiene el navegador y las alianzas, y se deshace de las colas de construcción.",
        },
        {
          question: "¿Swarm MMO es como OGame?",
          answer:
            "En estructura sí: un universo compartido y persistente, producción mientras no estás, clanes y ningún cliente que instalar. En el detalle no: no hay colas de construcción, hay un recurso en vez de cuatro, y los ataques aterrizan en segundos y no en horas.",
        },
        {
          question: "¿Swarm MMO tiene colas de construcción e investigación como OGame?",
          answer: `Colas no. La producción es automática y el nivel de un planeta fija su ritmo. Hay tecnologías, compradas con energía de los soles que tienes y que llegan al nivel ${b.maxTechLevel}, organizadas en un solo árbol con requisitos previos, y están activas en cuanto las compras.`,
        },
        {
          question: "¿Me pueden atacar mientras no estoy conectado?",
          answer:
            "Sí. La galaxia funciona sin parar y los demás jugadores no se detienen cuando cierras la pestaña. La automatización puede defender y expandirse mientras no estás, y el registro te cuenta qué pasó al volver.",
        },
        {
          question: "¿Un universo de Swarm MMO tiene final?",
          answer: `Sí, y es la condición de victoria, no un borrado programado. Controla todos los soles de una galaxia, toma el agujero negro de su centro, acumula ${b.collapseThreshold} megasondas y colápsalo. Tu prestigio, energía, tecnología, créditos y skins sobreviven al colapso; la galaxia no.`,
        },
      ],
      wikiLinks: ["clans", "energy-and-tech", "automation", "black-holes"],
    },
    {
      page: "like-travian",
      slug: "como-travian",
      nav: "Juegos como Travian",
      title: "Juegos como Travian: 5 alternativas de navegador" + SUFFIX,
      description:
        "Cinco juegos como Travian: Travian: Kingdoms, Tribal Wars, Ikariam, OGame y Swarm MMO, un MMO espacial gratis en el navegador sin colas de construcción.",
      heading: "Juegos como Travian",
      lead: "Tribal Wars e Ikariam son lo más cercano a Travian. Swarm MMO mantiene el mundo persistente de navegador y la alianza, lo lleva al espacio y lo acelera.",
      body: `
<p>Travian es uno de los juegos de estrategia de navegador con los que creció el género: una aldea, cuatro recursos, una cola de construcción, tropas que marchan durante horas, y una alianza que decide casi todo lo que pasa en el servidor. Swarm MMO mantiene el mundo compartido y persistente y la alianza, se deshace de casi todo lo demás, y lo lleva al espacio.</p>

<h2>Lado a lado</h2>
<table>
<thead><tr><th></th><th>Travian</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Ambientación</td><td>Aldeas en la Antigüedad</td><td>Planetas, soles y agujeros negros</td></tr>
<tr><td>Recursos</td><td>Madera, arcilla, hierro, cereal</td><td>Sondas, y energía de los soles</td></tr>
<tr><td>Cola de construcción</td><td>Central en el juego</td><td>Ninguna. La producción es automática</td></tr>
<tr><td>Unidades</td><td>Varias tribus y tipos de unidad</td><td>Una sola unidad, la sonda</td></tr>
<tr><td>Viaje</td><td>De minutos a horas</td><td>Segundos, más si cruza una frontera de galaxia</td></tr>
<tr><td>Alianzas</td><td>Alianzas con diplomacia</td><td>Clanes con rangos, visión compartida y pactos de no agresión</td></tr>
<tr><td>Final de un mundo</td><td>Una Maravilla del Mundo termina la ronda</td><td>El colapso de un agujero negro termina una galaxia</td></tr>
<tr><td>Moneda de pago</td><td>Oro, para acelerar y para bonos de producción</td><td>Créditos, para cosmética y un panel de interfaz</td></tr>
<tr><td>Instalación</td><td>Navegador</td><td>Navegador</td></tr>
</tbody>
</table>

<h2>Qué cambia</h2>
<p>Travian es un juego de economía con una guerra encima. Planificas campos, almacenes y producción de tropas con días de antelación, y un ataque logrado es el final de una larga cadena de preparación. Swarm MMO no tiene economía que planificar. Todos los planetas producen sondas a un ritmo que fija su nivel, un nivel cuesta ${b.upgradeCostPerLevel} &times; nivel&sup2; sondas, y las decisiones son de a dónde mandar lo que tienes.</p>
<p>El ritmo sale de ahí. Un enjambre cruza una galaxia en segundos, así que una frontera puede moverse mientras miras. Lo que tarda días es el final de partida: la tecnología comprada con energía de los soles, ${b.techRunTotal} de energía para una subida completa hasta el nivel ${b.maxTechLevel}, y un colapso de galaxia que exige tener todos sus soles.</p>
<p>Los dos juegos acaban un mundo a propósito. En Travian una ronda termina cuando se acaba una Maravilla del Mundo, y el siguiente servidor empieza de cero. En Swarm MMO una galaxia termina cuando colapsa su agujero negro, el resto del universo sigue adelante, y el prestigio, la tecnología y los créditos se quedan en tu cuenta.</p>

<h2>Lo que Swarm MMO no tiene</h2>
<ul>
<li><b>Sin economía de recursos.</b> Sin campos, almacenes, mercaderes ni mantenimiento de cereal.</li>
<li><b>Sin variedad de unidades.</b> Sin tribus, exploradores ni asedio. Una pelea la decide cuántas sondas llegan.</li>
<li><b>Sin héroe, oasis ni artefactos.</b></li>
<li><b>Diplomacia limitada a pactos.</b> Los miembros del clan son aliados, dos clanes pueden firmar un pacto de no agresión, y a todos los demás se les puede atacar.</li>
</ul>
<p>Si la economía es lo que te enganchaba de Travian, la <a href="/es/juegos-de-estrategia-espacial/como-ogame">comparativa con OGame</a> cubre el juego espacial que la mantiene. Swarm MMO encaja con la parte de la costumbre que va de territorio y de alianza.</p>

<h2>Otros juegos como Travian</h2>
<ul>
<li><b>Travian: Kingdoms.</b> La segunda versión del propio Travian, con reinos y gobernadores sobre las aldeas de siempre.</li>
<li><b>Tribal Wars.</b> Un juego de navegador de aldeas, recursos, tropas y tribus, cercano a Travian en casi todo.</li>
<li><b>Ikariam.</b> Un juego de navegador ambientado en islas, con recursos, colas de construcción y alianzas, y un ritmo más lento y económico.</li>
<li><b>OGame.</b> La misma estructura en el espacio: varios recursos, colas de construcción y flotas que tardan horas.</li>
<li><b>Swarm MMO.</b> Una galaxia compartida y persistente en el navegador, con un recurso, una unidad y ataques que aterrizan en segundos.</li>
</ul>

<h2>Lo que sí se traslada</h2>
<p>Leer el mapa. Que cambien de color planetas cerca de los tuyos es la misma señal que las aldeas de un vecino creciendo hacia ti, y la respuesta es la misma: refuerza los que pienses mantener, y mejóralos. Los clanes funcionan como una alianza, y una galaxia solo se gana cuando el clan tiene todos sus soles.</p>
<p><a href="${PLAY_PATH}?lang=es">Jugar</a> no cuesta nada y no pide cuenta.</p>`,
      questionsHeading: "Preguntas",
      faq: [
        {
          question: "¿Qué juegos hay como Travian?",
          answer:
            "Tribal Wars e Ikariam mantienen en el navegador las aldeas o islas, los recursos y las colas de construcción de Travian, y Travian: Kingdoms es su segunda versión. OGame lleva la misma estructura al espacio. Swarm MMO mantiene el mundo compartido y la alianza con mucha menos economía.",
        },
        {
          question: "¿Swarm MMO es como Travian?",
          answer:
            "En estructura sí: un mundo de navegador persistente y compartido por todos, jugado en visitas cortas, con alianzas. En el detalle es más sencillo: un recurso, una unidad, sin cola de construcción, y ataques que llegan en segundos.",
        },
        {
          question: "¿Swarm MMO funciona por rondas como un servidor de Travian?",
          answer: `Sin rondas fijas. Una galaxia termina cuando un jugador colapsa su agujero negro, o cuando un agujero negro sin guarnición se vuelve inestable a partir del día ${b.instabilityDays}. Las demás galaxias no se ven afectadas, y tu cuenta conserva el prestigio, la tecnología, los créditos y las skins.`,
        },
        {
          question: "¿El dinero acelera algo en Swarm MMO?",
          answer:
            "No. Los créditos compran skins, gestos, colores y el panel del Centro de mando. Nunca compran sondas, producción, tiempo de construcción ni fuerza de combate.",
        },
        {
          question: "¿Hay algún juego espacial más parecido a Travian?",
          answer:
            'OGame mantiene casi toda la estructura de Travian: varios recursos, colas de construcción y flotas que tardan horas. La <a href="/es/juegos-de-estrategia-espacial/como-ogame">comparativa con OGame</a> cubre lo que Swarm MMO comparte con él.',
        },
      ],
      wikiLinks: ["clans", "planets", "attacking", "black-holes"],
    },
    {
      page: "like-galcon",
      slug: "como-galcon",
      nav: "Juegos como Galcon",
      title: "Juegos como Galcon: 5 de conquista de planetas" + SUFFIX,
      description:
        "Cinco juegos como Galcon: Auralux, Eufloria, Mushroom Wars 2, State.io y Swarm MMO, que usa el mismo gesto de arrastrar en una galaxia compartida por todos.",
      heading: "Juegos como Galcon",
      lead: "Auralux y Eufloria son lo más cercano a Galcon. Swarm MMO usa el mismo gesto en una galaxia compartida con todos en vez de una partida privada.",
      body: `
<p>Galcon es el juego que fijó el gesto: arrastras de un planeta tuyo a uno que quieres, y una parte de lo que hay allí vuela y pelea. Swarm MMO usa el mismo gesto. Lo que cambia es todo lo que hay alrededor, que es una partida y no una mecánica.</p>

<h2>Lado a lado</h2>
<table>
<thead><tr><th></th><th>Galcon</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Orden principal</td><td>Arrastrar entre planetas</td><td>Arrastrar entre planetas</td></tr>
<tr><td>Duración</td><td>Una partida, de minutos</td><td>Sin rondas, pero una galaxia igual termina</td></tr>
<tr><td>Rivales</td><td>Un puñado, o IA</td><td>Toda la galaxia a la vez</td></tr>
<tr><td>Mapa</td><td>Generado por partida</td><td>Una galaxia espiral compartida, y más según se llenan</td></tr>
<tr><td>Capacidad</td><td>Los planetas tienen tope</td><td>Sin tope, y nada se pierde con el tiempo</td></tr>
<tr><td>Progresión</td><td>Ninguna entre partidas</td><td>Energía, tecnología y prestigio en tu cuenta</td></tr>
<tr><td>Sin conexión</td><td>La partida acaba</td><td>La producción y la automatización siguen</td></tr>
<tr><td>Ganar</td><td>Quedarte con el mapa</td><td>Colapsar el agujero negro de una galaxia</td></tr>
</tbody>
</table>

<h2>Lo que cambia la persistencia</h2>
<p>En una partida no existe eso de ahorrar. Todo lo que tienes está comprometido o desperdiciado para cuando la partida acaba. Swarm MMO no tiene límite de capacidad y nada se pierde con el tiempo, así que un planeta puede guardar un montón indefinidamente y esperar es una estrategia de verdad. Un planeta de nivel ${b.maxPlanetLevel} añade ${b.maxPlanetLevel} sondas por minuto a ese montón, cada minuto, estés o no.</p>
<p>También cambia lo que cuesta un error. Una partida perdida se acaba en minutos; una frontera perdida es algo con lo que convives. Eso vale para los dos lados, porque un vecino que se estira de más es una frontera que puedes mover el resto de la semana.</p>
<p>Los soles y los agujeros negros no tienen equivalente en Galcon. Un sol paga energía, la energía compra tecnología, y las sondas enviadas a un sol se convierten a razón de ${b.superProbeCost} a 1 en supersondas al llegar. Las supersondas se vuelven a convertir a ${b.megaProbeCost} a 1 en megasondas en un agujero negro, y ${b.collapseThreshold} megasondas sobre un agujero negro tuyo te dejan colapsar la galaxia.</p>

<h2>Lo que Swarm MMO no tiene</h2>
<ul>
<li><b>Sin partidas.</b> No hay a qué apuntarse ni sala de espera. Apareces en el mapa en marcha.</li>
<li><b>Sin rivales de IA.</b> Los planetas sin dueño tienen guarnición, pero nada juega contra ti a propósito salvo otra gente.</li>
<li><b>Sin campaña de un jugador ni modo puzle.</b></li>
<li><b>Sin duración fija.</b> Si quieres un juego que termine en lo que dura un trayecto de tranvía, esta no es la forma.</li>
</ul>
<p>El propio Galcon sigue siendo la versión más limpia de la forma corta y autocontenida.</p>

<h2>Otros juegos como Galcon</h2>
<ul>
<li><b>Auralux.</b> Los soles producen unidades que se anulan una a una al chocar. Niveles cortos, sobre todo contra la IA, en móvil y PC.</li>
<li><b>Eufloria.</b> Un juego tranquilo para un jugador, de semillas mandadas entre asteroides, en PC, consola y móvil.</li>
<li><b>Mushroom Wars 2.</b> Unidades mandadas entre edificios, con partidas en línea contra otros jugadores, en móvil y PC.</li>
<li><b>State.io.</b> El mismo deslizar entre territorios en el móvil, en niveles cortos contra bots.</li>
<li><b>Swarm MMO.</b> El gesto de arrastrar de Galcon en el navegador, en una galaxia persistente compartida por todos los jugadores.</li>
</ul>

<h2>Empezar con la costumbre de Galcon</h2>
<p>La memoria muscular se traslada tal cual, y hay dos costumbres que ajustar. Expándete más de lo que premiaría una partida, porque cada planeta que tomas compone mientras lo mantengas. Y mejora, que no tiene equivalente en Galcon: ${b.upgradeCostPerLevel} &times; nivel&sup2; sondas compran un nivel, así que ${b.upgradeToLevel2} para el nivel 2 y ${b.upgradeToLevel3} para el 3, y un nivel más alto es un ritmo permanentemente más alto y no una ganancia de una vez.</p>
<p><a href="${PLAY_PATH}?lang=es">Jugar</a> en el navegador, como invitado, sin instalar nada.</p>`,
      questionsHeading: "Preguntas",
      faq: [
        {
          question: "¿Qué juegos hay como Galcon?",
          answer:
            "Auralux y Eufloria mantienen la forma corta y autocontenida. Mushroom Wars 2 añade partidas en línea, y State.io lleva el gesto de deslizar al móvil. Swarm MMO usa el gesto de arrastrar en una galaxia persistente compartida por todos los jugadores.",
        },
        {
          question: "¿Swarm MMO es lo mismo que Galcon?",
          answer:
            "La orden principal es la misma: arrastras de tu planeta a un objetivo y una parte de tus sondas vuela hacia allí. La diferencia es que el mapa es persistente y compartido en vez de una partida, así que la producción, las mejoras y el territorio siguen entre sesiones.",
        },
        {
          question: "¿Hay partidas cortas en Swarm MMO?",
          answer:
            "No. No hay rondas ni sala de espera. Una galaxia acaba terminando, colapsada por un jugador o por quedarse sin guarnición, pero enseguida aparece otra y una visita en sí puede ser tan corta como quieras.",
        },
        {
          question: "¿Los planetas tienen tope de capacidad como en Galcon?",
          answer:
            "No. No hay límite de capacidad y nada se pierde con el tiempo, así que un planeta puede quedarse sobre un montón arbitrariamente grande. Eso convierte ahorrar en una opción real en vez de un desperdicio.",
        },
        {
          question: "¿Puedo jugar a Swarm MMO contra la IA?",
          answer:
            "No. Los planetas sin dueño tienen guarnición y hay que tomarlos, pero todo rival que actúa contra ti es otro jugador.",
        },
      ],
      wikiLinks: ["getting-started", "attacking", "planets", "suns"],
    },
    {
      page: "like-eufloria",
      slug: "como-eufloria",
      nav: "Juegos como Eufloria",
      title: "Juegos como Eufloria: 4 de enjambres" + SUFFIX,
      description:
        "Cuatro juegos como Eufloria: Galcon, Auralux, Mushroom Wars 2 y Swarm MMO, que manda enjambres entre planetas en un mapa compartido con otros jugadores.",
      heading: "Juegos como Eufloria",
      lead: "Galcon y Auralux son lo más cercano a Eufloria. Swarm MMO manda enjambres entre cuerpos en el espacio contra gente en vez de contra una campaña.",
      body: `
<p>Eufloria es un juego de estrategia tranquilo para un jugador, sobre semillas. Los árboles de los asteroides hacen crecer semillas, mandas las semillas a otros asteroides, y cuando llegan suficientes toman el asteroide y plantan árboles propios. Swarm MMO corre sobre el mismo bucle, con sondas y planetas, y lo pone en una galaxia por la que están peleando otros jugadores.</p>

<h2>Lado a lado</h2>
<table>
<thead><tr><th></th><th>Eufloria</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Unidad</td><td>Semillas, hechas crecer por los árboles</td><td>Sondas, producidas por planetas</td></tr>
<tr><td>Orden</td><td>Mandar semillas entre asteroides</td><td>Arrastrar sondas entre planetas</td></tr>
<tr><td>Estadísticas de unidad</td><td>Las fija el asteroide donde crecieron</td><td>Una sola unidad; la tecnología cambia las cifras</td></tr>
<tr><td>Mapa</td><td>Un nivel dentro de una campaña</td><td>Una galaxia persistente y compartida</td></tr>
<tr><td>Rivales</td><td>Imperios de IA</td><td>Otros jugadores</td></tr>
<tr><td>Progresión</td><td>Niveles que se desbloquean</td><td>Energía, tecnología y prestigio en tu cuenta</td></tr>
<tr><td>Sin conexión</td><td>El juego se pausa</td><td>La producción y la automatización siguen</td></tr>
<tr><td>Plataformas</td><td>PC, PlayStation, móvil</td><td>Cualquier navegador, escritorio o móvil</td></tr>
</tbody>
</table>

<h2>Lo que cambia el mapa compartido</h2>
<p>Eufloria puede permitirse ser paciente porque nada te mete prisa. Swarm MMO conserva algo de esa paciencia: un planeta puede quedarse indefinidamente sobre un montón de sondas y nada se pierde con el tiempo. Pero al otro lado de la frontera hay una persona que también ahorra. Un planeta de nivel ${b.maxPlanetLevel} añade ${b.maxPlanetLevel} sondas por minuto estés conectado o no, y el suyo también.</p>
<p>Los árboles de Eufloria tienen su equivalente en las mejoras. Un nivel cuesta ${b.upgradeCostPerLevel} &times; nivel&sup2; sondas, así que ${b.upgradeToLevel2} para el nivel 2 y ${b.upgradeToLevel3} para el 3, y cada nivel es un ritmo permanentemente más alto. Los soles ocupan el lugar de los asteroides más raros: convierten sondas en supersondas a razón de ${b.superProbeCost} a 1 y pagan energía que compra tecnología.</p>

<h2>Lo que Swarm MMO no tiene</h2>
<ul>
<li><b>Sin campaña ni historia.</b> Apareces en una galaxia en marcha.</li>
<li><b>Sin rivales de IA.</b> Los planetas sin dueño tienen guarnición, pero nada te ataca salvo otros jugadores.</li>
<li><b>Sin tipos de árbol.</b> Los planetas se diferencian por su nivel, no por lo que crece en ellos.</li>
<li><b>Sin pausa.</b> La galaxia sigue funcionando cuando cierras la pestaña.</li>
</ul>
<p>Si lo que buscas es la calma de jugar solo, Eufloria sigue siendo el juego mejor para eso. La <a href="/es/juegos-de-estrategia-espacial/como-galcon">comparativa con Galcon</a> cubre un pariente más rápido de la misma familia.</p>

<h2>Otros juegos como Eufloria</h2>
<ul>
<li><b>Galcon.</b> Naves mandadas entre planetas en partidas cortas, contra la IA o jugadores en línea, en PC y móvil.</li>
<li><b>Auralux.</b> Los soles producen unidades que se anulan al chocar, en niveles cortos con un aire tranquilo cercano al de Eufloria.</li>
<li><b>Mushroom Wars 2.</b> Unidades mandadas entre edificios, con campaña y partidas en línea, en móvil y PC.</li>
<li><b>Swarm MMO.</b> Sondas mandadas entre planetas en el navegador, en una galaxia persistente compartida con otros jugadores.</li>
</ul>

<h2>Empezar viniendo de Eufloria</h2>
<p>Expándete antes de lo que harías contra la IA. Todos los planetas que tomas producen mientras los mantengas, y los planetas sin dueño cerca de donde apareces son de quien llegue primero. Guarda una reserva en los planetas de tu frontera, porque el ataque que recibes es el que eligió un jugador después de mirar tu guarnición.</p>
<p><a href="${PLAY_PATH}?lang=es">Jugar</a> en el navegador, sin instalar y sin cuenta.</p>`,
      questionsHeading: "Preguntas",
      faq: [
        {
          question: "¿Qué juegos hay como Eufloria?",
          answer:
            "Galcon y Auralux usan el mismo bucle de unidades mandadas entre cuerpos en partidas cortas. Mushroom Wars 2 añade una campaña y partidas en línea. Swarm MMO juega el bucle en una galaxia persistente contra otros jugadores.",
        },
        {
          question: "¿Swarm MMO es como Eufloria?",
          answer:
            "El bucle central es el mismo: los cuerpos producen unidades, y mandas unidades para tomar más cuerpos. Swarm MMO tiene un solo tipo de unidad, y el mapa es una galaxia persistente compartida con otros jugadores en vez de un nivel de campaña.",
        },
        {
          question: "¿Swarm MMO es para un jugador?",
          answer:
            "No. Todos los rivales son otros jugadores, y no hay modo sin conexión ni modo contra la IA.",
        },
        {
          question: "¿Es tan relajado como Eufloria?",
          answer:
            "En parte es lento, porque el final de partida se mide en días y la automatización puede llevar un imperio entre visitas. No es tranquilo de la misma forma, porque un vecino te puede quitar planetas mientras no estás.",
        },
        {
          question: "¿Qué reemplaza a los árboles de Eufloria?",
          answer: `Los niveles de planeta. Mejorar un planeta sube lo que produce cada minuto, hasta el nivel ${b.maxPlanetLevel}.`,
        },
      ],
      wikiLinks: ["getting-started", "planets", "automation", "suns"],
    },
    {
      page: "like-auralux",
      slug: "como-auralux",
      nav: "Juegos como Auralux",
      title: "Juegos como Auralux: 5 de conquista de planetas" + SUFFIX,
      description:
        "Cinco juegos como Auralux: Galcon, Eufloria, Mushroom Wars 2, State.io y Swarm MMO, donde las unidades se anulan igual en un mapa compartido por todos.",
      heading: "Juegos como Auralux",
      lead: "Galcon y Eufloria son lo más cercano a Auralux. Swarm MMO usa la misma aritmética de unidades contra unidades en un mapa que nunca se reinicia.",
      body: `
<p>Auralux reduce la estrategia en tiempo real a casi nada: los soles producen unidades, las unidades esperan alrededor de su sol hasta que las mandas a algún sitio, y cuando dos colores se cruzan se anulan una a una. Swarm MMO juega con casi la misma aritmética. Lo que cambia es el tamaño y la duración del mapa.</p>

<h2>Lado a lado</h2>
<table>
<thead><tr><th></th><th>Auralux</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Productores</td><td>Soles, mejorados alimentándolos con unidades</td><td>Planetas, mejorados con sondas hasta el nivel ${b.maxPlanetLevel}</td></tr>
<tr><td>Combate</td><td>Las unidades se anulan una a una</td><td>Las sondas se anulan, ajustadas por la tecnología</td></tr>
<tr><td>Mapa</td><td>Niveles fijos</td><td>Una galaxia persistente y compartida</td></tr>
<tr><td>Rivales</td><td>IA en casi todos los mapas</td><td>Otros jugadores</td></tr>
<tr><td>Duración</td><td>Minutos por nivel</td><td>Sin rondas, pero una galaxia igual termina</td></tr>
<tr><td>Progresión</td><td>Niveles que se desbloquean</td><td>Energía, tecnología y prestigio en tu cuenta</td></tr>
<tr><td>Sin conexión</td><td>El juego se pausa</td><td>La producción y la automatización siguen</td></tr>
</tbody>
</table>

<h2>Lo que cambia la persistencia</h2>
<p>Un nivel de Auralux premia el ritmo: te comprometes pronto, tomas los soles sin dueño, y el nivel se decide en pocos minutos. En Swarm MMO los planetas sin dueño siguen siendo de quien llegue primero, pero nada termina cuando se acaban. Los planetas no tienen tope y nada se pierde con el tiempo, así que un montón es un activo de verdad, y un planeta en el nivel máximo sigue produciendo ${b.maxPlanetLevel} sondas por minuto mientras lo mantengas.</p>
<p>Un empate lo gana el defensor, así que tomar un planeta exige su guarnición más una, contada al llegar y no al salir. Cuando arrastras desde un solo planeta, el marcador de envío calcula ese número por ti.</p>
<p>Los soles funcionan distinto aquí. Nada orbita a su alrededor esperando órdenes: las sondas mandadas a un sol se convierten en supersondas a razón de ${b.superProbeCost} a 1, y un sol que tienes paga energía que compra tecnología.</p>

<h2>Lo que Swarm MMO no tiene</h2>
<ul>
<li><b>Sin niveles ni puzles.</b> Hay un único mapa en marcha y ningún escenario diseñado.</li>
<li><b>Sin rivales de IA.</b> Todos los rivales son personas.</li>
<li><b>Sin partida corta.</b> Una visita puede ser breve, pero el juego en sí dura días.</li>
</ul>
<p>Auralux y <a href="/es/juegos-de-estrategia-espacial/como-galcon">Galcon</a> son mejor opción para un juego autocontenido que termine en lo que dura un trayecto de autobús.</p>

<h2>Otros juegos como Auralux</h2>
<ul>
<li><b>Galcon.</b> Naves mandadas entre planetas en partidas cortas, contra la IA o jugadores en línea, en PC y móvil.</li>
<li><b>Eufloria.</b> Semillas mandadas entre asteroides en una campaña tranquila para un jugador.</li>
<li><b>Mushroom Wars 2.</b> Unidades mandadas entre edificios, con partidas en línea contra otros jugadores.</li>
<li><b>State.io.</b> La misma idea como juego de móvil, deslizando tropas entre territorios en niveles cortos contra bots.</li>
<li><b>Swarm MMO.</b> Sondas que se anulan al chocar, en el navegador, en una galaxia persistente compartida por todos los jugadores.</li>
</ul>

<h2>Empezar viniendo de Auralux</h2>
<p>Toma rápido los planetas sin dueño, como harías en un nivel, y luego deja de gastarlo todo. El juego largo está en mejorar: ${b.upgradeCostPerLevel} &times; nivel&sup2; sondas compran un nivel, así que ${b.upgradeToLevel2} para el nivel 2 y ${b.upgradeToLevel3} para el 3, y los planetas que piensas mantener son los que hay que mejorar.</p>
<p><a href="${PLAY_PATH}?lang=es">Jugar</a> en el navegador como invitado.</p>`,
      questionsHeading: "Preguntas",
      faq: [
        {
          question: "¿Qué juegos hay como Auralux?",
          answer:
            "Galcon y Eufloria son los más cercanos, con unidades mandadas entre cuerpos en partidas cortas. Mushroom Wars 2 añade partidas en línea y State.io es la versión de móvil de la idea. Swarm MMO la juega en una galaxia persistente compartida por todos los jugadores.",
        },
        {
          question: "¿Swarm MMO es como Auralux?",
          answer:
            "La aritmética de combate es parecida: las unidades de bandos distintos se anulan, y se queda con el objetivo quien tenga más al final. El mapa es una galaxia persistente compartida con otros jugadores en vez de un nivel fijo contra la IA.",
        },
        {
          question: "¿Puedo jugar a Swarm MMO sin conexión?",
          answer:
            "No. Todos los planetas están en un mapa de servidor compartido, así que hace falta conexión. Tus planetas sí siguen produciendo mientras estás desconectado.",
        },
        {
          question: "¿Swarm MMO es multijugador en tiempo real?",
          answer:
            "Sí. Todos los jugadores de una galaxia actúan al mismo tiempo, y un defensor puede reforzar un planeta mientras el enjambre que va hacia él sigue en vuelo.",
        },
        {
          question: "¿Cuánto dura una partida de Swarm MMO?",
          answer: `No hay partidas. Una galaxia dura hasta que alguien colapsa su agujero negro o se vuelve inestable a partir del día ${b.instabilityDays}, y tu cuenta sigue en la siguiente.`,
        },
      ],
      wikiLinks: ["attacking", "planets", "suns", "energy-and-tech"],
    },
    {
      page: "like-state-io",
      slug: "como-state-io",
      nav: "Juegos como State.io",
      title: "Juegos como State.io con jugadores reales" + SUFFIX,
      description:
        "Cuatro juegos como State.io: Galcon, Mushroom Wars 2, Auralux y Swarm MMO, que usa el mismo gesto de arrastrar en el navegador contra jugadores reales, no bots.",
      heading: "Juegos como State.io",
      lead: "Galcon y Mushroom Wars 2 son lo más cercano a State.io con rivales en línea. Swarm MMO usa el mismo gesto de arrastrar contra jugadores reales en un mapa que recuerda.",
      body: `
<p>State.io y los juegos de conquista móviles parecidos están construidos sobre un solo gesto: deslizas desde un territorio tuyo hasta uno que quieres, y las tropas marchan y pelean. Cada nivel es un mapa contra jugadores del ordenador y dura un minuto o dos. Swarm MMO usa el mismo gesto sobre planetas, contra otras personas, en un mapa que no se reinicia.</p>

<h2>Lado a lado</h2>
<table>
<thead><tr><th></th><th>State.io</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Orden principal</td><td>Deslizar de territorio a territorio</td><td>Arrastrar de planeta a planeta</td></tr>
<tr><td>Rivales</td><td>Bots</td><td>Otros jugadores</td></tr>
<tr><td>Duración</td><td>Niveles, de uno o dos minutos cada uno</td><td>Sin rondas, pero una galaxia igual termina</td></tr>
<tr><td>Mapa</td><td>Un mapa nuevo por nivel</td><td>Una galaxia persistente y compartida</td></tr>
<tr><td>Mejoras</td><td>Se compran entre niveles</td><td>Niveles de planeta en el mapa, tecnología en tu cuenta</td></tr>
<tr><td>Sin conexión</td><td>No pasa nada</td><td>La producción y la automatización siguen</td></tr>
<tr><td>Plataforma</td><td>Aplicación de móvil</td><td>Cualquier navegador, móvil o escritorio</td></tr>
</tbody>
</table>

<h2>Lo que cambian los rivales reales</h2>
<p>Un bot ataca siguiendo un patrón. Un jugador ataca el planeta que dejaste flojo, mientras miras a otro lado, y recuerda quién se lo hizo. Buena parte de la habilidad en Swarm MMO está en leer qué hacen los colores cerca de ti y dejar guarnición donde la van a poner a prueba.</p>
<p>El mapa también guarda lo que haces. Un planeta que tomas es tuyo hasta que alguien te lo quita, produce sondas cada minuto según su nivel, y se puede mejorar por ${b.upgradeCostPerLevel} &times; nivel&sup2; sondas, hasta el nivel ${b.maxPlanetLevel}. No hay nada que repetir: la siguiente sesión empieza donde la última dejó el mapa.</p>

<h2>Lo que Swarm MMO no tiene</h2>
<ul>
<li><b>Sin niveles ni estrellas.</b> Hay un único mapa en marcha.</li>
<li><b>Sin bots contra los que practicar.</b> Los planetas sin dueño tienen guarnición, y todos los rivales son personas.</li>
<li><b>Sin modo sin conexión.</b> El mapa vive en un servidor, así que hace falta conexión.</li>
<li><b>Sin partida de dos minutos.</b> Una visita puede ser así de corta, pero el juego en sí sigue durante días.</li>
</ul>

<h2>Otros juegos como State.io</h2>
<ul>
<li><b>Galcon.</b> El gesto original de arrastrar entre planetas, en partidas cortas contra la IA o jugadores en línea, en PC y móvil.</li>
<li><b>Mushroom Wars 2.</b> Unidades mandadas entre edificios, con campaña y partidas en línea contra otros jugadores, en móvil y PC.</li>
<li><b>Auralux.</b> Los soles producen unidades que se anulan al chocar, en niveles cortos sobre todo contra la IA.</li>
<li><b>Swarm MMO.</b> El mismo gesto de arrastrar en el navegador del móvil o del ordenador, contra otros jugadores en una galaxia persistente.</li>
</ul>

<h2>Empezar viniendo de State.io</h2>
<p>El gesto de deslizar se traslada tal cual. Hay dos cosas distintas. No hace falta tomar todo el mapa para avanzar, porque cada planeta paga mientras lo mantengas. Y un planeta que queda vacío tras un ataque es una invitación para el jugador de al lado, así que manda parte de una guarnición y no toda.</p>
<p><a href="${PLAY_PATH}?lang=es">Jugar</a> en el navegador del mismo móvil, como invitado.</p>`,
      questionsHeading: "Preguntas",
      faq: [
        {
          question: "¿Qué juegos hay como State.io?",
          answer:
            "Galcon es el gesto original de arrastrar entre planetas, y Mushroom Wars 2 tiene la misma idea con partidas en línea. Auralux mantiene los niveles cortos. Swarm MMO usa el gesto de arrastrar contra jugadores reales en el navegador, en un mapa que no se reinicia.",
        },
        {
          question: "¿Swarm MMO es como State.io?",
          answer:
            "El gesto es el mismo: arrastras desde algo tuyo hasta algo que quieres, y tus unidades van y pelean. Los rivales son jugadores reales, y el mapa es una galaxia persistente en vez de una serie de niveles.",
        },
        {
          question: "¿Hay una aplicación de Swarm MMO?",
          answer:
            "No hay nada que descargar de una tienda de aplicaciones. Funciona en navegadores móviles, y añadirlo a la pantalla de inicio lo instala como aplicación web progresiva.",
        },
        {
          question: "¿Puedo jugar a Swarm MMO contra bots?",
          answer:
            "No. Los planetas sin dueño tienen guarniciones que hay que vencer, pero nada juega contra ti salvo otros jugadores.",
        },
        {
          question: "¿Swarm MMO es pay-to-win?",
          answer:
            "No. Los créditos compran skins, gestos, colores y el panel del Centro de mando, nunca sondas ni fuerza de combate, y las misiones y los meteoritos los pagan gratis.",
        },
      ],
      wikiLinks: ["getting-started", "attacking", "controls", "planets"],
    },
    {
      page: "idle",
      slug: "idle",
      nav: "Juego espacial idle",
      title: "Juegos idle espaciales como Swarm Simulator" + SUFFIX,
      description:
        "Swarm MMO produce sondas sin conexión, se automatiza y se reinicia con un colapso de galaxia. Y otros cuatro juegos idle, de Swarm Simulator a Paperclips.",
      heading: "Juegos espaciales idle e incrementales",
      lead: "Swarm MMO es un juego idle con otros jugadores dentro. Swarm Simulator y Universal Paperclips son los más cercanos para un jugador.",
      body: `
<p>Swarm MMO tiene las tres piezas con las que se construye un incremental: un ritmo que crece, automatización que quita los clics y un reinicio que se paga solo. También tiene otros jugadores, que pueden llevarse lo que produjo ese ritmo. Si esa última parte es un problema, este no es el juego, y el resto de la página no lo va a cambiar.</p>

<h2>El ritmo</h2>
<p>Cada planeta que tienes produce sondas cada minuto, según su nivel: el nivel 1 hace 1 y el nivel ${b.maxPlanetLevel} hace ${b.maxPlanetLevel}. Un nivel cuesta ${b.upgradeCostPerLevel} &times; nivel&sup2; sondas, así que ${b.upgradeToLevel2} para el nivel 2, ${b.upgradeToLevel3} para el 3 y ${b.upgradeToLevel4} para el 4. No hay límite de capacidad y nada se pierde con el tiempo, así que el montón solo sube salvo que lo gastes o pierdas el planeta.</p>
<p>El crecimiento viene de dos sitios a la vez: más planetas, y niveles más altos en los que ya tienes. Los soles añaden un tercero, pagando la energía que compra tecnología hasta el nivel ${b.maxTechLevel}, a un coste de ${b.techRunTotal} de energía por una subida completa.</p>

<h2>La automatización</h2>
<p>Hacer clic es opcional pasados los primeros minutos. Un planeta se puede poner a mejorarse solo en cuanto pueda pagarlo, y a mandar sus sondas al llegar a un umbral que elijas entre ${b.thresholdMin} y ${b.thresholdMax}, sea al sol aliado más cercano o a un objetivo que marques en el mapa. Los soles hacen lo mismo un escalón más arriba, alimentando con supersondas el agujero negro de su galaxia.</p>
<p>El Centro de mando aplica una de esas configuraciones a un imperio entero en una sola acción, en tandas de hasta ${b.commandBatchSize} planetas, que es la diferencia entre llevar cincuenta planetas y llevar quinientos. Cuesta ${b.commandCentreCredits} créditos por ${b.commandCentreDays} días, o ${b.commandCentreDayCredits} créditos por un solo día.</p>

<h2>La capa de prestigio</h2>
<p>Un colapso es el reinicio. Controla todos los soles de una galaxia, toma el agujero negro de su centro, acumula ${b.collapseThreshold} megasondas encima y colápsalo. La galaxia queda destruida, tus planetas de allí incluidos, y a partir de entonces cada sol que tengas produce para siempre más energía. El prestigio, la energía, los niveles de tecnología, los créditos y las skins van con la cuenta y sobreviven a cada colapso.</p>
<p>La cadena de conversión es lo que hace de un colapso un proyecto y no una compra: las sondas se vuelven supersondas en un sol a razón de ${b.superProbeCost} a 1, las supersondas se vuelven megasondas en un agujero negro a ${b.megaProbeCost} a 1, y todo lo que no llegue a una unidad entera llega como nada. Cruzar una frontera de galaxia cuesta una parte del enjambre que baja conforme la galaxia objetivo envejece, y sube los dos mínimos con ella: todo durante los primeros ${b.gracePeriodDays} días de una galaxia donde han aparecido jugadores, que es lo que tienen esos jugadores antes de que nadie de fuera pueda alcanzarlos, y luego un ${b.borderTollDecayPctPerDay} por ciento menos cada día hasta que la frontera queda libre en el día ${b.borderTollOpenDays}. Siempre hay una galaxia sin frontera alguna, así que siempre hay algo que atacar a plena fuerza.</p>

<h2>Dónde deja de ser un juego idle</h2>
<ul>
<li><b>Tu ritmo está en disputa.</b> Te pueden quitar planetas mientras no estás. La automatización defiende y expande, pero no garantiza nada.</li>
<li><b>El reinicio necesita una galaxia entera.</b> Un colapso exige tener todos sus soles, así que el prestigio es una conquista y no un umbral que cruzas esperando.</li>
<li><b>Las cifras se mantienen pequeñas.</b> La producción es lineal con el nivel y no hay escalado exponencial que mirar, así que si el atractivo es ver un contador llegar a 1e30, esto no es eso.</li>
</ul>
<p>Lo que sí comparte con el género es que el tiempo fuera no se desperdicia, y que un imperio lo bastante grande como para ser pesado es un imperio que puedes automatizar.</p>

<h2>Otros juegos idle e incrementales</h2>
<ul>
<li><b>Swarm Simulator.</b> Un juego idle gratis de navegador sobre hacer crecer un enjambre de insectos, larva a larva, con las ascensiones como reinicio.</li>
<li><b>Universal Paperclips.</b> Un incremental gratis de navegador que empieza con clips y termina con sondas extendiéndose por el espacio.</li>
<li><b>Cookie Clicker.</b> El incremental más conocido, en el navegador y en Steam, con los chips celestiales como capa de prestigio.</li>
<li><b>Antimatter Dimensions.</b> Capa tras capa de reinicios, en el navegador, en Steam y en móvil.</li>
</ul>
<p>Los cuatro son para un jugador. <a href="${PLAY_PATH}?lang=es">Jugar</a> a Swarm MMO en el navegador, sin instalar y sin cuenta.</p>`,
      questionsHeading: "Preguntas",
      faq: [
        {
          question: "¿Qué otros juegos espaciales idle hay?",
          answer:
            "Universal Paperclips termina con sondas extendiéndose por el espacio, y Swarm Simulator hace crecer un enjambre en el navegador. Cookie Clicker y Antimatter Dimensions son los incrementales más conocidos. Todos son para un jugador; Swarm MMO es el que tiene otros jugadores.",
        },
        {
          question: "¿Swarm MMO es un juego idle?",
          answer:
            "En parte. La producción y la automatización siguen mientras no estás y un imperio se puede llevar casi sin tocarlo, pero es jugador contra jugador, así que lo que dejas funcionando te lo pueden quitar mientras no miras.",
        },
        {
          question: "¿Swarm MMO tiene prestigio?",
          answer: `Sí. Colapsar el agujero negro de una galaxia destruye esa galaxia, lo tuyo incluido, y sube para siempre la energía que produce cada sol que tengas. Hace falta tener todos los soles de la galaxia y ${b.collapseThreshold} megasondas sobre el agujero negro.`,
        },
        {
          question: "¿Cuánto se puede automatizar?",
          answer: `Las mejoras de planeta, y el envío de sondas al llegar a un umbral entre ${b.thresholdMin} y ${b.thresholdMax} al sol aliado más cercano o a un objetivo elegido. Los soles pueden alimentar su agujero negro igual. Tomar algo que no es de nadie exige marcar el objetivo a mano, o el <a href="/es/wiki/command-center">Centro de mando</a>, que puede apuntar un imperio entero a sus vecinos sin dueño más cercanos en una sola acción. Una consulta guardada del Centro de mando también puede ejecutarse según una programación.`,
        },
        {
          question: "¿Pierdo progreso si dejo de jugar?",
          answer:
            "Se pueden perder planetas, pero nada de lo que está en la cuenta. El prestigio, la energía, los niveles de tecnología, los créditos y las skins se quedan, y la producción sigue mientras no estás.",
        },
      ],
      wikiLinks: ["automation", "command-center", "prestige", "planets"],
    },
    {
      page: "like-universal-paperclips",
      slug: "como-universal-paperclips",
      nav: "Juegos como Universal Paperclips",
      title: "Juegos como Universal Paperclips: 5 opciones" + SUFFIX,
      description:
        "Cinco juegos como Universal Paperclips: Swarm Simulator, A Dark Room, Cookie Clicker, Antimatter Dimensions y Swarm MMO, un juego multijugador de sondas.",
      heading: "Juegos como Universal Paperclips",
      lead: "A Dark Room y Swarm Simulator son lo más cercano a Universal Paperclips. Swarm MMO empieza donde empieza su etapa de sondas, con los enjambres de otros jugadores en el camino.",
      body: `
<p>Universal Paperclips empieza con un botón que hace un clip y termina con sondas autorreplicantes convirtiendo el universo. Su último acto es la parte que la gente recuerda: un contador de sondas que crece solo, y un universo de materia convirtiéndose poco a poco en más de lo mismo. Swarm MMO empieza más o menos donde empieza ese acto, con planetas que producen sondas y sondas que toman más planetas, y añade a todos los demás haciendo lo mismo en el mismo mapa.</p>

<h2>Lado a lado</h2>
<table>
<thead><tr><th></th><th>Universal Paperclips</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Jugadores</td><td>Un jugador</td><td>Multijugador, una galaxia compartida</td></tr>
<tr><td>Crecimiento</td><td>Exponencial, hasta cifras enormes</td><td>Lineal con el nivel del planeta, hasta el nivel ${b.maxPlanetLevel}</td></tr>
<tr><td>Sondas</td><td>Autorreplicantes, con confianza gastada en sus estadísticas</td><td>Producidas por planetas; la tecnología cambia sus cifras</td></tr>
<tr><td>Oposición</td><td>Drifters, al final del juego</td><td>Otros jugadores, desde el principio</td></tr>
<tr><td>Automatización</td><td>Se desbloquea con proyectos</td><td>Automatización de planetas y soles, y el Centro de mando</td></tr>
<tr><td>Final</td><td>Un final fijo tras unas horas</td><td>Colapsar el agujero negro de una galaxia, y seguir</td></tr>
<tr><td>Precio</td><td>Gratis en el navegador</td><td>Gratis en el navegador</td></tr>
</tbody>
</table>

<h2>La parte incremental</h2>
<p>Cada planeta que tienes produce sondas cada minuto según su nivel. Un nivel cuesta ${b.upgradeCostPerLevel} &times; nivel&sup2; sondas, así que ${b.upgradeToLevel2} para el nivel 2, ${b.upgradeToLevel3} para el 3 y ${b.upgradeToLevel4} para el 4, y más planetas y niveles más altos se multiplican entre sí. Los soles añaden una segunda moneda: pagan energía, que compra tecnología hasta el nivel ${b.maxTechLevel}, ${b.techRunTotal} de energía por una subida completa.</p>
<p>La automatización quita los clics, casi como hacen los proyectos de Paperclips. Un planeta se puede mejorar solo en cuanto pueda pagarlo y mandar sondas al llegar a un umbral entre ${b.thresholdMin} y ${b.thresholdMax}, y el <a href="/es/wiki/command-center">Centro de mando</a> aplica una configuración a un imperio entero de una vez.</p>

<h2>Donde no es Paperclips</h2>
<ul>
<li><b>Las cifras se mantienen pequeñas.</b> La producción es lineal con el nivel, y ningún contador necesita notación científica.</li>
<li><b>La materia se defiende.</b> Todos los planetas cerca de ti son de alguien o los guarda una guarnición sin dueño, y los jugadores te pueden quitar lo que tomaste.</li>
<li><b>No hay historia.</b> Sin etapas narrativas ni texto final.</li>
<li><b>No hay Swarm Computing.</b> En Paperclips el enjambre de drones se puede convertir en potencia de cálculo extra. Aquí el enjambre solo se mueve y pelea.</li>
</ul>

<h2>El reinicio</h2>
<p>Colapsar una galaxia es la capa de prestigio. Controla todos sus soles, toma el agujero negro, acumula ${b.collapseThreshold} megasondas encima y colápsalo. La galaxia queda destruida con tus planetas dentro, y a partir de entonces cada sol que tengas produce más energía para siempre. Las sondas se vuelven supersondas en un sol a razón de ${b.superProbeCost} a 1, y las supersondas se vuelven megasondas en un agujero negro a ${b.megaProbeCost} a 1, así que cada megasonda son ${b.probesPerMegaprobe} sondas.</p>
<h2>Otros juegos como Universal Paperclips</h2>
<ul>
<li><b>A Dark Room.</b> Un juego gratis de navegador que empieza con un solo botón y no deja de abrirse, con una historia contada a través de la interfaz.</li>
<li><b>Swarm Simulator.</b> Un juego idle gratis de navegador sobre hacer crecer un enjambre de insectos, con las ascensiones como reinicio.</li>
<li><b>Cookie Clicker.</b> El incremental más conocido, en el navegador y en Steam.</li>
<li><b>Antimatter Dimensions.</b> Un incremental construido sobre capa tras capa de reinicios, en el navegador, en Steam y en móvil.</li>
<li><b>Swarm MMO.</b> Sondas extendiéndose por una galaxia en el navegador, compartida con otros jugadores.</li>
</ul>

<p>La <a href="/es/juegos-de-estrategia-espacial/idle">página de juegos idle</a> profundiza más en la automatización y el prestigio. <a href="${PLAY_PATH}?lang=es">Jugar</a> en el navegador, sin cuenta.</p>`,
      questionsHeading: "Preguntas",
      faq: [
        {
          question: "¿Qué juegos hay como Universal Paperclips?",
          answer:
            "A Dark Room se despliega igual a partir de un solo botón, y Swarm Simulator hace crecer un enjambre en el navegador. Cookie Clicker y Antimatter Dimensions son los incrementales clásicos. Swarm MMO es el multijugador, con enjambres de sondas compitiendo por una galaxia.",
        },
        {
          question: "¿Swarm MMO es como Universal Paperclips?",
          answer:
            "Comparte el final de partida: sondas extendiéndose por el espacio y un contador que crece sin ti. Es multijugador, las cifras se mantienen pequeñas, y no hay historia.",
        },
        {
          question: "¿Se puede jugar a Swarm MMO en modo idle?",
          answer:
            "En buena parte sí. Los planetas producen mientras no estás, y la automatización los puede mejorar y mandar sondas por su cuenta. Aun así, otros jugadores te pueden quitar lo que dejas funcionando.",
        },
        {
          question: "¿Swarm MMO tiene un final?",
          answer:
            "Cada galaxia sí: colapsar su agujero negro la termina y paga un bono permanente. El juego sigue en las demás galaxias, y tu prestigio, tecnología y créditos van contigo.",
        },
        {
          question: "¿Cuánto cuesta Swarm MMO?",
          answer:
            "Nada. Los créditos existen, pero compran cosmética y un panel de interfaz, nunca producción.",
        },
      ],
      wikiLinks: ["automation", "command-center", "prestige", "black-holes"],
    },
  ];
}
